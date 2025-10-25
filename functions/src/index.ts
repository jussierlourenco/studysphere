// functions/src/index.ts
import * as functions from "firebase-functions/v1";
import * as admin from "firebase-admin";
import { CallableContext } from "firebase-functions/v1/https";
import { endOfWeek, startOfWeek } from "date-fns";
import { ptBR } from "date-fns/locale";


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
  day: number; // 0 = Domingo, 1 = Segunda, etc.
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
};


export const regenerateWeek = functions
  .region("us-central1")
  .https.onCall(async (data: RegenerateWeekData, context: CallableContext) => {
    if (!context.auth) {
      throw new functions.https.HttpsError("unauthenticated", "Você precisa estar logado.");
    }
    const userId = context.auth.uid;
    const { planId, weekStartDateString, availability } = data;

    if (!planId || !weekStartDateString || !availability) {
      throw new functions.https.HttpsError("invalid-argument", "Dados incompletos ou inválidos (planId, weekStartDateString, availability).");
    }

    try {
      const weekStart = startOfWeek(new Date(weekStartDateString), { locale: ptBR });
      const weekEnd = endOfWeek(new Date(weekStartDateString), { locale: ptBR });

      // --- ROBUST AVAILABILITY HANDLING ---
      // Create a complete map for all 7 days (0-6)
      const availabilityMap = new Map<number, number>();
      for (let i = 0; i < 7; i++) {
        availabilityMap.set(i, 0); // Default to 0 hours
      }
      // Populate with user-provided hours
      availability.forEach(a => {
        if (a.day >= 0 && a.day <= 6) {
          availabilityMap.set(a.day, a.hours);
        }
      });


      const disciplinesSnap = await db
        .collection("users").doc(userId).collection("plans").doc(planId)
        .collection("disciplines").get();

      if (disciplinesSnap.empty) {
        throw new functions.https.HttpsError("not-found", "Nenhuma disciplina encontrada para este plano.");
      }

      const disciplines: Discipline[] = [];
      disciplinesSnap.forEach((doc) => {
        disciplines.push({ id: doc.id, ...doc.data() } as Discipline);
      });
      disciplines.sort((a, b) => b.importanceWeight - a.importanceWeight);

      const totalWeightPoints = disciplines.reduce((sum, disc) => sum + disc.importanceWeight, 0);

      // Calculate total slots from the robust map
      let totalAvailableSlots = 0;
      availabilityMap.forEach(hours => {
        totalAvailableSlots += Math.floor((hours * 60) / BLOCK_DURATION_MINUTES);
      });

      if (totalAvailableSlots === 0) {
        return { success: true, blocksCreated: 0, message: "Nenhum horário disponível para estudo." };
      }
      if (totalWeightPoints === 0) {
        throw new functions.https.HttpsError("failed-precondition", "O peso das disciplinas é zero. Não é possível planejar.");
      }


      const idealBlocksPerDiscipline: { [key: string]: number } = {};
      let totalIdealBlocks = 0;
      const minutesPerWeightPoint = (totalAvailableSlots * BLOCK_DURATION_MINUTES) / totalWeightPoints;

      disciplines.forEach((disc) => {
        const ideal = Math.round((disc.importanceWeight * minutesPerWeightPoint) / BLOCK_DURATION_MINUTES);
        idealBlocksPerDiscipline[disc.id] = ideal;
        totalIdealBlocks += ideal;
      });

      let diff = totalAvailableSlots - totalIdealBlocks;
      let discIndex = 0;
      while (diff !== 0 && disciplines.length > 0) {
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


      const finalBlocks: NewScheduledBlock[] = [];
      const blocksPlacedPerDiscipline: { [key: string]: number } = {};
      disciplines.forEach((d) => { blocksPlacedPerDiscipline[d.id] = 0; });

      // Iterate through each day of the week (0-6)
      for (let dayIndex = 0; dayIndex < 7; dayIndex++) {
        const availableHours = availabilityMap.get(dayIndex) || 0;
        let slotsForThisDay = Math.floor((availableHours * 60) / BLOCK_DURATION_MINUTES);
        let disciplinePointer = 0;

        // Fill the slots for the current day
        while (slotsForThisDay > 0 && disciplinePointer < disciplines.length) {
          const currentDiscipline = disciplines[disciplinePointer];

          if (blocksPlacedPerDiscipline[currentDiscipline.id] < idealBlocksPerDiscipline[currentDiscipline.id]) {
            const blockDate = new Date(weekStart);
            blockDate.setDate(blockDate.getDate() + dayIndex);

            finalBlocks.push({
              userId: userId,
              planId: planId,
              disciplineId: currentDiscipline.id,
              disciplineName: currentDiscipline.name,
              durationMinutes: BLOCK_DURATION_MINUTES,
              studyType: "theory",
              date: admin.firestore.Timestamp.fromDate(blockDate),
            });
            blocksPlacedPerDiscipline[currentDiscipline.id]++;
            slotsForThisDay--;
          }
          // Move to the next discipline to ensure distribution
          disciplinePointer++;
        }
      }

      const batch = db.batch();
      const blocksRef = db.collection("users").doc(userId).collection("scheduled_blocks");
      const oldBlocksQuery = blocksRef
        .where("planId", "==", planId) // Filter by planId as well
        .where("date", ">=", admin.firestore.Timestamp.fromDate(weekStart))
        .where("date", "<=", admin.firestore.Timestamp.fromDate(weekEnd));

      const oldBlocksSnap = await oldBlocksQuery.get();
      oldBlocksSnap.forEach((doc) => batch.delete(doc.ref));

      finalBlocks.forEach((block) => {
        const newDocRef = blocksRef.doc(); // Create a new doc ref for each block
        batch.set(newDocRef, block);
      });

      await batch.commit();

      return { success: true, blocksCreated: finalBlocks.length };
    } catch (error) {
      console.error("Erro detalhado ao replanejar semana: ", error);
      if (error instanceof functions.https.HttpsError) {
        throw error;
      }
      throw new functions.https.HttpsError("internal", "Falha interna ao gerar o planejamento.", { details: (error as Error).message });
    }
  });

// Adicionando uma linha vazia no final para corrigir eol-last implicitamente
