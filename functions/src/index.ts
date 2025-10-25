// functions/src/index.ts
import * as functions from "firebase-functions/v1";
import * as admin from "firebase-admin";
import {CallableContext} from "firebase-functions/v1/https"; // Importa o tipo para 'context'

admin.initializeApp();
const db = admin.firestore();

const BLOCK_DURATION_MINUTES = 80;

// Tipos (Definidos no backend para segurança)
type Discipline = {
  id: string;
  name: string;
  importanceWeight: number;
};

type Availability = {
  day: number; // 0 = Dom, 1 = Seg, ..., 6 = Sab
  hours: number;
};

// Tipo para os dados esperados do frontend
type RegenerateWeekData = {
  planId: string;
  weekStartDateString: string;
  availability: Availability[];
};

// ---- A FUNÇÃO CHAMÁVEL "REPLANEJAR" ----

// CORREÇÃO 1: Definir a região ANTES de .https
export const regenerateWeek = functions // <-- Defina a região aqui
  .https.onCall(async (data: RegenerateWeekData, context: CallableContext) => { // <-- CORREÇÃO 2: Adicionados tipos
    // 1. Validar Autenticação
    if (!context.auth) {
      throw new functions.https.HttpsError(
        "unauthenticated",
        "Você precisa estar logado.",
      );
    }
    const userId = context.auth.uid;

    // 2. Validar Dados de Entrada (agora com tipo)
    const {planId, weekStartDateString, availability} = data;

    if (!planId || !weekStartDateString || !availability) {
      throw new functions.https.HttpsError(
        "invalid-argument",
        "Dados incompletos (planId, weekStartDateString, availability).",
      );
    }

    const weekStart = new Date(weekStartDateString);
    const weekEnd = new Date(weekStart);
    weekEnd.setDate(weekEnd.getDate() + 6);

    try {
      // 3. Lógica do Pareto
      const disciplinesSnap = await db
        .collection("users")
        .doc(userId)
        .collection("plans")
        .doc(planId)
        .collection("disciplines")
        .get();

      if (disciplinesSnap.empty) {
        throw new functions.https.HttpsError("not-found", "Nenhuma disciplina encontrada neste plano.");
      }

      const disciplines: Discipline[] = [];
      disciplinesSnap.forEach((doc) => {
        disciplines.push({id: doc.id, ...doc.data()} as Discipline);
      });

      let totalAvailableMinutes = 0;
      let totalWeightPoints = 0;

      availability.forEach((day) => {
        totalAvailableMinutes += day.hours * 60;
      });
      disciplines.forEach((disc) => {
        totalWeightPoints += disc.importanceWeight;
      });

      if (totalAvailableMinutes === 0 || totalWeightPoints === 0) {
        throw new functions.https.HttpsError("failed-precondition", "Tempo disponível ou disciplinas (com peso) insuficientes.");
      }

      const minutesPerWeightPoint = totalAvailableMinutes / totalWeightPoints;
      const newBlocksPool: any[] = []; // 'any' aqui é aceitável temporariamente

      disciplines.forEach((disc) => {
        const timeForThisDisc = disc.importanceWeight * minutesPerWeightPoint;
        const numBlocks = Math.round(timeForThisDisc / BLOCK_DURATION_MINUTES);

        for (let i = 0; i < numBlocks; i++) {
          newBlocksPool.push({
            userId: userId,
            planId: planId,
            disciplineId: disc.id,
            disciplineName: disc.name,
            durationMinutes: BLOCK_DURATION_MINUTES,
            studyType: "theory",
          });
        }
      });

      // 4. Distribuir os blocos
      const finalBlocks: any[] = []; // 'any' aqui é aceitável temporariamente
      let dayIndex = 0;
      newBlocksPool.forEach((block) => {
        while (availability[dayIndex % 7].hours === 0) {
          dayIndex++;
        }

        const dayOffset = availability[dayIndex % 7].day;
        const blockDate = new Date(weekStart);
        blockDate.setDate(blockDate.getDate() + dayOffset);

        finalBlocks.push({
          ...block,
          date: admin.firestore.Timestamp.fromDate(blockDate),
        });

        dayIndex++;
      });

      // 5. Salvar no Firestore
      const batch = db.batch();
      const blocksRef = db.collection("users").doc(userId).collection("scheduled_blocks");

      const oldBlocksQuery = blocksRef
        .where("date", ">=", weekStart)
        .where("date", "<=", weekEnd);
      const oldBlocksSnap = await oldBlocksQuery.get();

      oldBlocksSnap.forEach((doc) => {
        batch.delete(doc.ref);
      });

      finalBlocks.forEach((block) => {
        const newBlockRef = blocksRef.doc();
        batch.set(newBlockRef, block);
      });

      await batch.commit();

      return {success: true, blocksCreated: finalBlocks.length};
    } catch (error) {
      console.error("Erro ao replanejar semana: ", error);
      // Log específico para HttpsError
      if (error instanceof functions.https.HttpsError) {
        throw error;
      }
      // Log genérico para outros erros
      throw new functions.https.HttpsError(
        "internal",
        "Falha ao gerar o planejamento.",
      );
    }
  });
