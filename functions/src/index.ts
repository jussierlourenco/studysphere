// functions/src/index.ts
import * as functions from "firebase-functions/v1"; 
import * as admin from "firebase-admin";
import { CallableContext } from "firebase-functions/v1/https";

admin.initializeApp();
const db = admin.firestore();

const BLOCK_DURATION_MINUTES = 80;
const SRS_INTERVALS_DAYS = [1, 7, 30, 90, 180];

// ------------------------------------------------
// ---- TIPOS DE DADOS (MOVIDOS PARA O TOPO) ----
// ------------------------------------------------

type Discipline = {
  id: string;
  name: string;
  importanceWeight: number;
};

type Availability = {
  day: number; // 0 = Dom, 1 = Seg, ..., 6 = Sab
  hours: number;
};

type RegenerateWeekData = {
  planId: string;
  weekStartDateString: string; 
  availability: Availability[];
};

type NewScheduledBlock = {
  userId: string;
  planId: string;
  disciplineId: string;
  disciplineName: string;
  durationMinutes: number;
  studyType: "theory" | "revision" | "questions"; 
  date: admin.firestore.Timestamp;
  importanceWeight: number;
};

type StudySessionInput = {
    planId: string;
    disciplineId: string;
    disciplineName: string;
    studyType: 'theory' | 'revision' | 'questions' | 'reading';
    topicIds: string[]; 
    date: string; 
};

// ------------------------------------------------
// ---- FUNÇÕES AUXILIARES ----
// ------------------------------------------------

function calculateDueDate(originalDate: Date, intervalDays: number): Date {
    const dueDate = new Date(originalDate);
    dueDate.setDate(dueDate.getDate() + intervalDays);
    return dueDate;
}

function calculateAccuracy(correct: number, attempted: number): number {
    return attempted > 0 ? (correct / attempted) * 100 : 0;
}

// ------------------------------------------------
// ---- FUNÇÃO 1: REPLANEJAR (PARETO) ----
// ------------------------------------------------

export const regenerateWeek = functions
  .region("southamerica-east1") 
  .https.onCall(async (data: RegenerateWeekData, context: CallableContext) => {
    if (!context.auth) {
      throw new functions.https.HttpsError("unauthenticated", "Você precisa estar logado.");
    }
    const userId = context.auth.uid;
    const { planId, weekStartDateString, availability } = data;

    if (!planId || !weekStartDateString || !availability || availability.length !== 7) {
      throw new functions.https.HttpsError("invalid-argument", "Dados incompletos ou inválidos.");
    }

    const weekStart = new Date(weekStartDateString);
    const weekEnd = new Date(weekStart);
    weekEnd.setDate(weekEnd.getDate() + 7);

    try {
        await db.runTransaction(async (transaction) => {
            const availabilityMap = new Map<number, number>();
            for(let i=0; i<7; i++) { availabilityMap.set(i, 0); } 
            availability.forEach((a: Availability) => availabilityMap.set(a.day, a.hours > 0 ? a.hours : 0));
            
            const disciplinesRef = db
                .collection("users").doc(userId).collection("plans").doc(planId)
                .collection("disciplines");
            const disciplinesSnap = await transaction.get(disciplinesRef);

            if (disciplinesSnap.empty) {
                throw new functions.https.HttpsError("not-found", "Nenhuma disciplina encontrada neste plano.");
            }

            const disciplines: Discipline[] = [];
            disciplinesSnap.forEach((doc) => {
                disciplines.push({ id: doc.id, ...doc.data() } as Discipline);
            });
            disciplines.sort((a, b) => b.importanceWeight - a.importanceWeight);

            const totalWeightPoints = disciplines.reduce((sum, disc) => sum + disc.importanceWeight, 0);

            let totalAvailableSlots = 0;
            availabilityMap.forEach(hours => {
                totalAvailableSlots += Math.floor((hours * 60) / BLOCK_DURATION_MINUTES);
            });

            if (totalAvailableSlots === 0 || totalWeightPoints === 0) {
              functions.logger.warn("Planejamento não gerado: slots ou pesos zerados.", {totalAvailableSlots, totalWeightPoints});
              return; // Sai da transação
            }

            const minutesPerWeightPoint = (totalAvailableSlots * BLOCK_DURATION_MINUTES) / totalWeightPoints; 
            const idealBlocksPerDiscipline: { [key: string]: number } = {};
            let totalIdealBlocks = 0;

            disciplines.forEach((disc) => {
                const ideal = Math.round((disc.importanceWeight * minutesPerWeightPoint) / BLOCK_DURATION_MINUTES);
                idealBlocksPerDiscipline[disc.id] = ideal;
                totalIdealBlocks += ideal;
            });

            let diff = totalAvailableSlots - totalIdealBlocks;
            let discIndex = 0;
            while (diff !== 0 && discIndex < disciplines.length * 2) {
                const discId = disciplines[discIndex % disciplines.length].id;
                if (diff > 0) {
                    idealBlocksPerDiscipline[discId]++;
                    diff--;
                } else if (idealBlocksPerDiscipline[discId] > 0) {
                    idealBlocksPerDiscipline[discId]--;
                    diff++;
                }
                discIndex++;
            }

            const finalBlocks: NewScheduledBlock[] = [];
            const blocksPlacedPerDiscipline: { [key: string]: number } = {};
            disciplines.forEach((d) => { blocksPlacedPerDiscipline[d.id] = 0; });

            for (let i = 0; i < 7; i++) {
                const dayDate = new Date(weekStart);
                dayDate.setDate(dayDate.getDate() + i);
                let slotsForThisDay = Math.floor(((availabilityMap.get(i) || 0) * 60) / BLOCK_DURATION_MINUTES);
                let currentDiscIdx = 0;
                while(slotsForThisDay > 0 && currentDiscIdx < disciplines.length) {
                    const discipline = disciplines[currentDiscIdx];
                    if((blocksPlacedPerDiscipline[discipline.id] || 0) < idealBlocksPerDiscipline[discipline.id]) {
                         finalBlocks.push({
                            userId: userId,
                            planId: planId,
                            disciplineId: discipline.id,
                            disciplineName: discipline.name,
                            durationMinutes: BLOCK_DURATION_MINUTES,
                            studyType: "theory",
                            date: admin.firestore.Timestamp.fromDate(dayDate),
                            importanceWeight: discipline.importanceWeight,
                        });
                        blocksPlacedPerDiscipline[discipline.id]++;
                        slotsForThisDay--;
                    }
                    currentDiscIdx++;
                }
            }

            const blocksRef = db.collection("users").doc(userId).collection("scheduled_blocks");
            const oldBlocksQuery = blocksRef
                .where("planId", "==", planId)
                .where("date", ">=", weekStart)
                .where("date", "<", weekEnd); 
            const oldBlocksSnap = await transaction.get(oldBlocksQuery);

            functions.logger.info(`Deletando ${oldBlocksSnap.size} blocos antigos para o plano ${planId}.`);
            oldBlocksSnap.forEach((doc) => transaction.delete(doc.ref));
            finalBlocks.forEach((block) => {
                const newBlockRef = blocksRef.doc();
                transaction.set(newBlockRef, block)
            });
        });

        functions.logger.info(`Planejamento refeito com sucesso para ${userId} no plano ${planId}`);
        return { success: true };

    } catch (error) {
      functions.logger.error("Erro CRÍTICO ao replanejar semana: ", error, {data});
      if (error instanceof functions.https.HttpsError) {
        throw error;
      }
      throw new functions.https.HttpsError("internal", "Falha catastrófica ao gerar o planejamento.", { detail: (error as Error).message });
    }
  });


// ------------------------------------------------
// ---- FUNÇÃO 2: AGENDAR REVISÕES (SRS) ----
// ------------------------------------------------

export const scheduleReviews = functions
    .region("southamerica-east1")
    .https.onCall(async (data: StudySessionInput, context: CallableContext) => {
        if (!context.auth) {
            throw new functions.https.HttpsError("unauthenticated", "Usuário não autenticado.");
        }
        const userId = context.auth.uid;

        if (data.studyType !== 'theory' && data.studyType !== 'reading') {
            return { success: false, message: "Apenas estudos de teoria/leitura geram novas revisões." };
        }

        if (!data.topicIds || data.topicIds.length === 0) {
            return { success: false, message: "Sessão sem tópicos associados não gera revisões." };
        }

        const batch = db.batch();
        const reviewsRef = db.collection("users").doc(userId).collection("reviews");

        const originalStudyDate = new Date(data.date);
        const topicsRef = db.collection(`users/${userId}/plans/${data.planId}/disciplines/${data.disciplineId}/topics`);

        const topicIdsForQuery = data.topicIds.slice(0, 10);
        const topicsSnap = await topicsRef.where(admin.firestore.FieldPath.documentId(), 'in', topicIdsForQuery).get();
        const topicIdToNameMap = new Map<string, string>();
        topicsSnap.forEach(doc => {
            topicIdToNameMap.set(doc.id, doc.data().name || "Tópico sem nome");
        });

        let reviewsScheduledCount = 0;

        for (const topicId of data.topicIds) {
            const topicName = topicIdToNameMap.get(topicId) || "Tópico não encontrado";

            for (const intervalDays of SRS_INTERVALS_DAYS) {

                const dueDate = calculateDueDate(originalStudyDate, intervalDays);

                const newReviewRef = reviewsRef.doc();
                batch.set(newReviewRef, {
                    userId: userId,
                    planId: data.planId,
                    disciplineId: data.disciplineId,
                    topicId: topicId,
                    topicName: topicName,
                    disciplineName: data.disciplineName,
                    dueDate: admin.firestore.Timestamp.fromDate(dueDate),
                    originalStudyDate: admin.firestore.Timestamp.fromDate(originalStudyDate),
                    intervalDays: intervalDays,
                    status: 'programmed',
                    createdAt: admin.firestore.FieldValue.serverTimestamp(),
                });
                reviewsScheduledCount++;
            }
        }

        if (reviewsScheduledCount > 0) {
            await batch.commit();
        }

        return { success: true, reviewsScheduled: reviewsScheduledCount };
    });


// ------------------------------------------------
// ---- FUNÇÃO 3: OBTER ESTATÍSTICAS (KPIs) ----
// ------------------------------------------------

export const getDashboardStats = functions
    .region("southamerica-east1")
    .https.onCall(async (data, context) => {
        if (!context.auth) {
            throw new functions.https.HttpsError("unauthenticated", "Usuário não autenticado.");
        }
        const userId = context.auth.uid;

        try {
            const sessionsRef = db.collection("users").doc(userId).collection("study_sessions");
            const sessionsSnap = await sessionsRef.get();

            let totalDurationSeconds = 0;
            let totalQuestionsCorrect = 0;
            let totalQuestionsAttempted = 0;
            const sessions = sessionsSnap.docs.map(doc => doc.data());

            // 1. Agregação Primária
            sessions.forEach(session => {
                totalDurationSeconds += session.durationSeconds || 0;
                totalQuestionsCorrect += session.questionsCorrect || 0;
                totalQuestionsAttempted += session.questionsAttempted || 0;
            });

            // 2. Tabela de Desempenho por Tópico (Top Erros)
            const topicPerformance: { [topicId: string]: { name: string, correct: number, attempted: number, disciplineName: string } } = {};

            sessions.forEach(session => {
                const topicIds = (session.topicIds || []);
                const topicFraction = (topicIds.length > 0) ? 1 / topicIds.length : 1;

                topicIds.forEach((topicId: string) => {
                    if (!topicPerformance[topicId]) {
                        topicPerformance[topicId] = {
                            name: "Tópico Desconhecido",
                            correct: 0,
                            attempted: 0,
                            disciplineName: session.disciplineName || 'Geral',
                        };
                    }

                    topicPerformance[topicId].correct += (session.questionsCorrect || 0) * topicFraction;
                    topicPerformance[topicId].attempted += (session.questionsAttempted || 0) * topicFraction;
                });
            });

            // Converte para um array ordenado
            const topErrorTopics = Object.entries(topicPerformance)
                .map(([id, data]) => ({
                    ...data,
                    id,
                    errors: data.attempted - data.correct,
                    accuracy: calculateAccuracy(data.correct, data.attempted),
                }))
                .filter(item => item.attempted > 0 && item.errors > 0)
                .sort((a, b) => b.errors - a.errors)
                .slice(0, 10);

            // 3. Estrutura de Retorno Final
            return {
                totalTimeHours: Math.floor(totalDurationSeconds / 3600),
                totalTimeMinutes: Math.round((totalDurationSeconds % 3600) / 60),
                totalQuestionsAttempted,
                globalAccuracy: calculateAccuracy(totalQuestionsCorrect, totalQuestionsAttempted),
                topErrorTopics,
                evolutionTimeline: [],
                disciplinePerformance: [],
            };

        } catch (error) {
            functions.logger.error("Erro no getDashboardStats:", error);
            throw new functions.https.HttpsError("internal", "Falha ao calcular estatísticas.");
        }
    });
    