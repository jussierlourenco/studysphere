// functions/src/index.ts
import * as functions from "firebase-functions/v1"; 
import * as admin from "firebase-admin";
import { CallableContext } from "firebase-functions/v1/https";
import { zonedTimeToUtc, toDate } from 'date-fns-tz';

admin.initializeApp();
const db = admin.firestore();

const BLOCK_DURATION_MINUTES = 80;

// Tipos
type Discipline = {
  id: string;
  name: string;
  importanceWeight: number;
  planId: string; // Adicionado para referência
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

// Tipo para os blocos que vamos criar (inclui o peso)
type NewScheduledBlock = {
  userId: string;
  planId: string;
  disciplineId: string;
  disciplineName: string;
  durationMinutes: number;
  studyType: "theory" | "revision" | "questions"; 
  date: admin.firestore.Timestamp;
  importanceWeight: number; // <--- O PESO ADICIONADO
};


// ---- A FUNÇÃO CHAMÁVEL "REPLANEJAR" v3 (COM TIMEZONE FIX) ----

export const regenerateWeek = functions
  .region("southamerica-east1") 
  .https.onCall(async (data: RegenerateWeekData, context: CallableContext) => {
    if (!context.auth) {
      throw new functions.https.HttpsError("unauthenticated", "Você precisa estar logado.");
    }
    const userId = context.auth.uid;
    const { planId, weekStartDateString, availability } = data;

    if (!planId || !weekStartDateString || !availability) {
      throw new functions.https.HttpsError("invalid-argument", "Dados incompletos ou inválidos.");
    }

    // --- FIX DE TIMEZONE ---
    // Converte a data string do cliente para um objeto Date UTC, assumindo o fuso horário do cliente.
    // Isso evita problemas de "off-by-one" day.
    const weekStart = zonedTimeToUtc(weekStartDateString, 'America/Sao_Paulo'); // Use um fuso relevante
    const weekEnd = new Date(weekStart);
    weekEnd.setDate(weekEnd.getDate() + 6);
    // --- FIM DO FIX ---


    try {
        // 1. Criar um mapa de disponibilidade completo e seguro
        const availabilityMap = new Map<number, number>();
        for(let i=0; i<7; i++) { availabilityMap.set(i, 0); } // Inicializa com 0 horas
        availability.forEach(a => availabilityMap.set(a.day, a.hours > 0 ? a.hours : 0));
        
        // 2. Buscar Disciplinas e Calcular Proporção Ideal (Pareto)
        const disciplinesSnap = await db
            .collection("users").doc(userId).collection("plans").doc(planId)
            .collection("disciplines").get();

        if (disciplinesSnap.empty) {
            throw new functions.https.HttpsError("not-found", "Nenhuma disciplina encontrada neste plano.");
        }

        const disciplines: Discipline[] = [];
        disciplinesSnap.forEach((doc) => {
            disciplines.push({ id: doc.id, ...doc.data() } as Discipline);
        });
        disciplines.sort((a, b) => b.importanceWeight - a.importanceWeight); // Ordena por peso

        let totalWeightPoints = disciplines.reduce((sum, disc) => sum + disc.importanceWeight, 0);
        
        let totalAvailableSlots = 0;
        availabilityMap.forEach(hours => {
            totalAvailableSlots += Math.floor((hours * 60) / BLOCK_DURATION_MINUTES);
        });
        
        if (totalAvailableSlots === 0 || totalWeightPoints === 0) {
          functions.logger.warn("Planejamento não gerado: slots ou pesos zerados.", {totalAvailableSlots, totalWeightPoints});
          return { success: true, blocksCreated: 0, message: "Sem horas disponíveis ou disciplinas com peso." };
        }
        
        // Lógica de cálculo de blocos ideais
        const minutesPerWeightPoint = (totalAvailableSlots * BLOCK_DURATION_MINUTES) / totalWeightPoints; 
        const idealBlocksPerDiscipline: { [key: string]: number } = {};
        let totalIdealBlocks = 0;

        disciplines.forEach((disc) => {
            const ideal = Math.round((disc.importanceWeight * minutesPerWeightPoint) / BLOCK_DURATION_MINUTES);
            idealBlocksPerDiscipline[disc.id] = ideal;
            totalIdealBlocks += ideal;
        });

        // Ajuste fino para erros de arredondamento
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
        
        // 3. Lógica de Distribuição Diária (Simplificada e Robusta)
        const finalBlocks: NewScheduledBlock[] = [];
        const blocksPlacedPerDiscipline: { [key: string]: number } = {};
        disciplines.forEach((d) => { blocksPlacedPerDiscipline[d.id] = 0; });

        for (let i = 0; i < 7; i++) {
            const dayDate = new Date(weekStart);
            dayDate.setDate(dayDate.getDate() + i);

            let slotsForThisDay = Math.floor(((availabilityMap.get(i) || 0) * 60) / BLOCK_DURATION_MINUTES);
            
            // Distribui as disciplinas no dia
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

        // 4. Salvar no Firestore
        const batch = db.batch();
        const blocksRef = db.collection("users").doc(userId).collection("scheduled_blocks");
        
        const oldBlocksQuery = blocksRef
            .where("planId", "==", planId)
            .where("date", ">=", weekStart)
            .where("date", "<=", weekEnd);
            
        const oldBlocksSnap = await oldBlocksQuery.get();

        oldBlocksSnap.forEach((doc) => batch.delete(doc.ref));
        finalBlocks.forEach((block) => batch.set(blocksRef.doc(), block));

        await batch.commit();

        functions.logger.info(`Planejamento refeito para ${userId} no plano ${planId}`, {blocksCreated: finalBlocks.length});
        return { success: true, blocksCreated: finalBlocks.length };

    } catch (error) {
      functions.logger.error("Erro CRÍTICO ao replanejar semana: ", error, {data});
      if (error instanceof functions.https.HttpsError) {
        throw error;
      }
      throw new functions.https.HttpsError("internal", "Falha catastrófica ao gerar o planejamento.", { detail: (error as Error).message });
    }
  });
  
// ---- A FUNÇÃO CHAMÁVEL "AGENDAR REVISÕES" ----
// Tipo simplificado da sessão que o frontend envia (para o Histórico)
type StudySessionInput = {
    planId: string;
    disciplineId: string;
    disciplineName: string;
    studyType: 'theory' | 'revision' | 'questions' | 'reading';
    topicIds: string[]; // IDs dos tópicos estudados (vazio se for revisão/questões)
    date: string; // Frontend deve enviar como string ISO: new Date().toISOString()
};

const SRS_INTERVALS_DAYS = [1, 7, 30, 90, 180]; // 1d, 7d, 30d, 90d, 180d

function calculateDueDate(originalDate: Date, intervalDays: number): Date {
    const dueDate = new Date(originalDate);
    dueDate.setDate(dueDate.getDate() + intervalDays);
    return dueDate;
}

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
        
        // Garante que a data seja um objeto Date a partir da string ISO
        const originalStudyDate = toDate(data.date);

        // Busca os nomes dos tópicos de forma eficiente
        const topicsRef = db.collection(`users/${userId}/plans/${data.planId}/disciplines/${data.disciplineId}/topics`);
        const topicsSnap = await topicsRef.where(admin.firestore.FieldPath.documentId(), 'in', data.topicIds).get();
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
