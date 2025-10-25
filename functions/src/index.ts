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
  // Defina a região para ser a mesma do seu Firestore (ex: southamerica-east1)
  // Se seu projeto está em "us-central1", mude aqui.
  .region("us-central1")
  .https.onCall(async (data, context) => {
    // 1. onCall já valida autenticação.
    if (!context.auth) {
      throw new functions.https.HttpsError(
        "unauthenticated",
        "Você precisa estar logado para executar esta ação."
      );
    }
    const userId = context.auth.uid;

    // 2. Validar Dados de Entrada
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

    // Define o início (Domingo) e fim (Sábado) da semana
    const weekStart = new Date(weekStartDateString);
    const weekEnd = endOfWeek(weekStart);

    let finalBlocks: any[] = [];
    try {
      finalBlocks = []; // Garante que o array está limpo
      // --- 3. Lógica do Pareto (O Cérebro) ---

      // a. Buscar todas as disciplinas do plano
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

      // b. Calcular o tempo total disponível e o peso total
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

      // c. Calcular o "valor" de cada ponto de peso
      const minutesPerWeightPoint = totalAvailableMinutes / totalWeightPoints;

      // d. Alocar o tempo para cada disciplina e criar "blocos"
      const newBlocksPool: any[] = [];
      disciplines.forEach(disc => {
        const timeForThisDisc = disc.importanceWeight * minutesPerWeightPoint;
        // Arredonda para o número de blocos mais próximo
        const numBlocks = Math.round(timeForThisDisc / BLOCK_DURATION_MINUTES);

        for (let i = 0; i < numBlocks; i++) {
          newBlocksPool.push({
            userId: userId,
            planId: planId,
            disciplineId: disc.id,
            disciplineName: disc.name, // Denormalizado
            durationMinutes: BLOCK_DURATION_MINUTES,
            studyType: "theory", // V1: Todos são "teoria" (podemos melhorar depois)
          });
        }
      });
      
      // --- 4. Distribuir os blocos na semana (Round-Robin) ---
      
      let dayIndex = 0;
      newBlocksPool.forEach(block => {
        // Pula dias sem horas disponíveis
        while(availability[dayIndex % 7]?.hours === 0) {
          dayIndex++;
        }
        
        const dayOffset = availability[dayIndex % 7]?.day;
        // Check for undefined dayOffset before proceeding
        if (dayOffset === undefined) {
          // This can happen if the availability array is smaller than expected
          // or dayIndex goes out of bounds. We can skip this block.
           console.warn(`Skipping block distribution for pool index ${dayIndex} due to missing availability.`);
           return; // Skip this iteration
        }
        
        const blockDate = new Date(weekStart);
        blockDate.setDate(blockDate.getDate() + dayOffset);
        
        finalBlocks.push({
          ...block,
          date: admin.firestore.Timestamp.fromDate(blockDate),
        });
        
        dayIndex++;
      });

      // --- 5. Salvar no Firestore (Deletar antigos, Adicionar novos) ---
      const batch = db.batch();
      const blocksRef = db.collection("users").doc(userId).collection("scheduled_blocks");

      // a. Deletar blocos antigos da semana
      const oldBlocksQuery = blocksRef
        .where("planId", "==", planId)
        .where("date", ">=", weekStart)
        .where("date", "<=", weekEnd);
      const oldBlocksSnap = await oldBlocksQuery.get();
      
      oldBlocksSnap.forEach(doc => {
        batch.delete(doc.ref);
      });

      // b. Adicionar os novos blocos
      finalBlocks.forEach(block => {
        const newBlockRef = blocksRef.doc(); // Cria ID automático
        batch.set(newBlockRef, block);
      });

      await batch.commit();

      return { success: true, blocksCreated: finalBlocks.length };
      
    } catch (error) {
      console.error("Erro ao replanejar semana: ", error);
      // Assegura que o erro original seja propagado se for um HttpsError
      if (error instanceof functions.https.HttpsError) {
        throw error;
      }
      throw new functions.https.HttpsError(
        "internal",
        "Falha ao gerar o planejamento."
      );
    }
  });
