// functions/src/index.ts
import * as functions from "firebase-functions";
import * as admin from "firebase-admin";
import { endOfWeek } from "date-fns";

admin.initializeApp();
const db = admin.firestore();

/**
 * Define o tamanho padrão dos blocos de estudo em minutos.
 */
const BLOCK_DURATION_MINUTES = 80; // 1 hora e 20 minutos (pode ajustar)

// ---- Tipos (Definidos no backend para segurança) ----
type Discipline = {
  id: string;
  name: string;
  importanceWeight: number; // 1-5
  // ...outros campos
};

type Availability = {
  day: number; // 0 = Dom, 1 = Seg, ..., 6 = Sab
  hours: number;
};

// ---- A FUNÇÃO CHAMÁVEL "REPLANEJAR" ----

export const regenerateWeek = functions
  .region("us-central1")
  .https.onCall(async (data, context) => {
    if (!context.auth) {
      throw new functions.https.HttpsError(
        "unauthenticated",
        "Você precisa estar logado para executar esta ação."
      );
    }
    const userId = context.auth.uid;

    const { planId, weekStartDateString, availability } = data as {
      planId: string;
      weekStartDateString: string;
      availability: Availability[];
    };

    if (!planId || !weekStartDateString || !availability) {
      throw new functions.https.HttpsError(
        "invalid-argument",
        "Dados incompletos (planId, weekStartDateString, availability)."
      );
    }

    const weekStart = new Date(weekStartDateString);
    const weekEnd = endOfWeek(weekStart);

    let finalBlocks: any[] = [];
    try {
      finalBlocks = [];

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
        disciplines.push({ id: doc.id, ...doc.data() } as Discipline);
      });

      let totalAvailableMinutes = 0;
      let totalWeightPoints = 0;
      
      availability.forEach(day => {
        totalAvailableMinutes += day.hours * 60;
      });
      disciplines.forEach(disc => {
        totalWeightPoints += disc.importanceWeight;
      });

      if (totalAvailableMinutes === 0 || totalWeightPoints === 0) {
        throw new functions.https.HttpsError("failed-precondition", "Tempo disponível ou disciplinas (com peso) insuficientes.");
      }

      const minutesPerWeightPoint = totalAvailableMinutes / totalWeightPoints;

      const newBlocksPool: any[] = [];
      disciplines.forEach(disc => {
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
      
      let dayIndex = 0;
      newBlocksPool.forEach(block => {
        while(availability[dayIndex % 7]?.hours === 0) {
          dayIndex++;
        }
        
        const dayOffset = availability[dayIndex % 7]?.day;
        if (dayOffset === undefined) {
           console.warn(`Skipping block distribution for pool index ${dayIndex} due to missing availability.`);
           return;
        }
        
        const blockDate = new Date(weekStart);
        blockDate.setDate(blockDate.getDate() + dayOffset);
        
        finalBlocks.push({
          ...block,
          date: admin.firestore.Timestamp.fromDate(blockDate),
        });
        
        dayIndex++;
      });

      const batch = db.batch();
      const blocksRef = db.collection("users").doc(userId).collection("scheduled_blocks");

      const oldBlocksQuery = blocksRef
        .where("planId", "==", planId)
        .where("date", ">=", admin.firestore.Timestamp.fromDate(weekStart))
        .where("date", "<=", admin.firestore.Timestamp.fromDate(weekEnd));
        
      const oldBlocksSnap = await oldBlocksQuery.get();
      
      oldBlocksSnap.forEach(doc => {
        batch.delete(doc.ref);
      });

      finalBlocks.forEach(block => {
        const newBlockRef = blocksRef.doc();
        batch.set(newBlockRef, block);
      });

      await batch.commit();

      return { success: true, blocksCreated: finalBlocks.length };
      
    } catch (error) {
      console.error("Erro ao replanejar semana: ", error);
      if (error instanceof functions.https.HttpsError) {
        throw error;
      }
      throw new functions.https.HttpsError(
        "internal",
        "Falha ao gerar o planejamento."
      );
    }
  });