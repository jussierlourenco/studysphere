// functions/src/index.ts
import * as functions from "firebase-functions/v1"; 
import * as admin from "firebase-admin";
import { CallableContext } from "firebase-functions/v1/https";

admin.initializeApp();
const db = admin.firestore();

const BLOCK_DURATION_MINUTES = 80;

// Tipos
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


// ---- A FUNÇÃO CHAMÁVEL "REPLANEJAR" v2 (FINAL) ----

export const regenerateWeek = functions
  .region("southamerica-east1") // Mantenha sua região correta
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
    weekEnd.setDate(weekEnd.getDate() + 6);

    try {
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

      let totalWeightPoints = 0;
      disciplines.forEach((disc) => {
        totalWeightPoints += disc.importanceWeight;
      });

      let totalAvailableSlots = 0;
      availability.forEach((day) => {
        totalAvailableSlots += Math.floor((day.hours * 60) / BLOCK_DURATION_MINUTES);
      });

      if (totalAvailableSlots === 0 || totalWeightPoints === 0) {
        throw new functions.https.HttpsError("failed-precondition", "Tempo disponível ou disciplinas (com peso) insuficientes.");
      }

      const minutesPerWeightPoint = (totalAvailableSlots * BLOCK_DURATION_MINUTES) / totalWeightPoints; 
      const idealBlocksPerDiscipline: { [key: string]: number } = {};
      let totalIdealBlocks = 0;

      disciplines.forEach((disc) => {
        const ideal = Math.round((disc.importanceWeight * minutesPerWeightPoint) / BLOCK_DURATION_MINUTES);
        idealBlocksPerDiscipline[disc.id] = ideal;
        totalIdealBlocks += ideal;
      });

      // Ajuste fino (para erros de arredondamento)
      let diff = totalAvailableSlots - totalIdealBlocks;
      let discIndex = 0;
      while (diff !== 0) {
        const discId = disciplines[discIndex % disciplines.length].id;
        if (diff > 0) {
          idealBlocksPerDiscipline[discId]++;
          diff--;
        } else if (idealBlocksPerDiscipline[discId] > 0) {
          idealBlocksPerDiscipline[discId]--;
          diff++;
        }
        discIndex++;
        if (discIndex > disciplines.length * 2 && diff !== 0) break;
      }

      // 3. Lógica de Distribuição Diária
      const finalBlocks: NewScheduledBlock[] = [];
      const blocksPlacedPerDiscipline: { [key: string]: number } = {};
      disciplines.forEach((d) => { blocksPlacedPerDiscipline[d.id] = 0; });

      for (let i = 0; i < 7; i++) {
        const currentDayAvailability = availability.find((a) => a.day === i);
        if (!currentDayAvailability || currentDayAvailability.hours === 0) continue;

        const slotsForThisDay = Math.floor((currentDayAvailability.hours * 60) / BLOCK_DURATION_MINUTES);
        let slotsFilledToday = 0;
        let disciplinePointer = 0;

        while (slotsFilledToday < slotsForThisDay && disciplinePointer < disciplines.length * totalAvailableSlots) {
          const currentDiscipline = disciplines[disciplinePointer % disciplines.length];
          if (blocksPlacedPerDiscipline[currentDiscipline.id] < idealBlocksPerDiscipline[currentDiscipline.id]) {
            const blockDate = new Date(weekStart);
            blockDate.setDate(blockDate.getDate() + i);

            finalBlocks.push({
              userId: userId,
              planId: planId,
              disciplineId: currentDiscipline.id,
              disciplineName: currentDiscipline.name,
              durationMinutes: BLOCK_DURATION_MINUTES,
              studyType: "theory", 
              date: admin.firestore.Timestamp.fromDate(blockDate),
              importanceWeight: currentDiscipline.importanceWeight, // <--- SALVANDO O PESO
            });
            blocksPlacedPerDiscipline[currentDiscipline.id]++;
            slotsFilledToday++;
          }
          disciplinePointer++;
        }
      }

      // 4. Salvar no Firestore
      const batch = db.batch();
      const blocksRef = db.collection("users").doc(userId).collection("scheduled_blocks");
      const oldBlocksQuery = blocksRef.where("date", ">=", weekStart).where("date", "<=", weekEnd);
      const oldBlocksSnap = await oldBlocksQuery.get();

      oldBlocksSnap.forEach((doc) => batch.delete(doc.ref));
      finalBlocks.forEach((block) => batch.set(blocksRef.doc(), block));

      await batch.commit();

      return { success: true, blocksCreated: finalBlocks.length };
    } catch (error) {
      console.error("Erro ao replanejar semana: ", error);
      if (error instanceof functions.https.HttpsError) {
        throw error;
      }
      throw new functions.https.HttpsError("internal", "Falha ao gerar o planejamento.");
    }
  });
  // functions/src/index.ts (Abaixo de regenerateWeek)

// ... (imports, tipos, regenerateWeek function) ...

/**
 * Funções de Utilidade para o SRS
 */
const SRS_INTERVALS_DAYS = [1, 7, 30, 90, 180]; // 1d, 7d, 30d, 90d, 180d

function calculateDueDate(originalDate: Date, intervalDays: number): Date {
    const dueDate = new Date(originalDate);
    dueDate.setDate(dueDate.getDate() + intervalDays);
    return dueDate;
}

// Tipo simplificado da sessão que o frontend envia (para o Histórico)
type StudySessionInput = {
    planId: string;
    disciplineId: string;
    disciplineName: string;
    studyType: 'theory' | 'revision' | 'questions' | 'reading';
    topicIds: string[]; // IDs dos tópicos estudados (vazio se for revisão/questões)
    date: admin.firestore.Timestamp | Date; // O frontend pode enviar Date() ou um Timestamp
};


// ---- A FUNÇÃO CHAMÁVEL "AGENDAR REVISÕES" ----

export const scheduleReviews = functions
    .region("southamerica-east1") // Mantenha sua região
    .https.onCall(async (data: StudySessionInput, context: CallableContext) => {
        if (!context.auth) {
            throw new functions.https.HttpsError("unauthenticated", "Usuário não autenticado.");
        }
        const userId = context.auth.uid;
        
        // 1. Verificação de Regras
        // Apenas sessões de 'theory' ou 'reading' (estudo novo) geram revisões
        if (data.studyType !== 'theory' && data.studyType !== 'reading') {
            return { success: false, message: "Apenas estudos de teoria/leitura geram novas revisões." };
        }
        
        if (!data.topicIds || data.topicIds.length === 0) {
            return { success: false, message: "Sessão sem tópicos associados não gera revisões." };
        }

        const batch = db.batch();
        const reviewsRef = db.collection("users").doc(userId).collection("reviews");
        
        // O frontend envia a data da sessão. Garantimos que seja um objeto Date.
        const originalStudyDate = (data.date instanceof Date) ? data.date : (data.date as admin.firestore.Timestamp).toDate();
        
        let reviewsScheduledCount = 0;

        // 2. Itera sobre todos os tópicos cobertos na sessão
        for (const topicId of data.topicIds) {
            
            // É complexo buscar o nome do tópico aqui de forma eficiente.
            // Vamos criar a revisão com dados temporários e o frontend fará o display.
            const topicName = "Tópico Associado"; 

            // 3. Cria a tarefa de revisão para cada intervalo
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
        
        await batch.commit();

        return { success: true, reviewsScheduled: reviewsScheduledCount };
    });