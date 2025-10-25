
// functions/src/index.ts
import * as functions from "firebase-functions/v1";
import * as admin from "firebase-admin";
import { CallableContext } from "firebase-functions/v1/https";
// @ts-ignore
import { endOfWeek } from "date-fns";

admin.initializeApp();
const db = admin.firestore();

const BLOCK_DURATION_MINUTES = 80;

// Tipos
type Discipline = {
  id: string;
  name: string;
  importanceWeight: number;
  // Adicionando qualquer outra propriedade que possa vir do doc.data()
  [key: string]: any;
};

type Availability = {
  day: number; // 0 for Sunday, 1 for Monday, etc.
  hours: number;
};

type RegenerateWeekData = {
  planId: string;
  weekStartDateString: string;
  availability: Availability[];
};

export const regenerateWeek = functions
  .region("us-central1")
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
    const weekEnd = endOfWeek(new Date(weekStartDateString));

    try {
      functions.logger.info("Iniciando regenerateWeek", { userId, planId, weekStart });

      // 1. Buscar Disciplinas
      const disciplinesSnap = await db
        .collection("users").doc(userId).collection("plans").doc(planId)
        .collection("disciplines").get();

      if (disciplinesSnap.empty) {
        throw new functions.https.HttpsError("not-found", "Nenhuma disciplina encontrada no plano.");
      }

      const disciplines: Discipline[] = [];
      disciplinesSnap.forEach((doc) => {
        disciplines.push({ id: doc.id, ...doc.data() } as Discipline);
      });
      // Ordena por peso para priorizar as mais importantes
      disciplines.sort((a, b) => b.importanceWeight - a.importanceWeight);
      functions.logger.info(`Encontradas ${disciplines.length} disciplinas.`);

      // 2. Calcular blocos totais disponíveis na semana
      let totalAvailableSlots = 0;
      availability.forEach((day) => {
        totalAvailableSlots += Math.floor((day.hours * 60) / BLOCK_DURATION_MINUTES);
      });

      if (totalAvailableSlots === 0) {
        throw new functions.https.HttpsError("failed-precondition", "Nenhum tempo de estudo disponível na semana.");
      }
      functions.logger.info(`Total de slots disponíveis na semana: ${totalAvailableSlots}`);

      // 3. Calcular a distribuição ideal de blocos por disciplina
      const totalWeightPoints = disciplines.reduce((sum, disc) => sum + disc.importanceWeight, 0);

      if (totalWeightPoints === 0) {
        throw new functions.https.HttpsError("failed-precondition", "O peso das disciplinas não pode ser zero.");
      }

      const idealBlocksPerDiscipline: { [key: string]: number } = {};
      let totalIdealBlocks = 0;
      disciplines.forEach((disc) => {
        const ideal = Math.round((disc.importanceWeight / totalWeightPoints) * totalAvailableSlots);
        idealBlocksPerDiscipline[disc.id] = ideal;
        totalIdealBlocks += ideal;
      });

      // 4. Ajuste fino para garantir que o total de blocos ideais seja igual ao disponível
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
        // Adiciona um disjuntor para evitar loops infinitos
        if (discIndex > disciplines.length * 2 && diff !== 0) break;
      }
      functions.logger.info("Distribuição de blocos ideal:", idealBlocksPerDiscipline);

      // 5. Distribuição dos blocos nos dias (LÓGICA REFEITA)
      const finalBlocks: any[] = [];
      const blocksPlacedPerDiscipline: { [key: string]: number } = {};
      disciplines.forEach(d => { blocksPlacedPerDiscipline[d.id] = 0; });

      // Itera sobre os dias da semana
      for (let i = 0; i < 7; i++) {
        const dayOfWeek = (weekStart.getUTCDay() + i) % 7; // Ajusta para o dia da semana correto
        const dayAvailability = availability.find(a => a.day === dayOfWeek);

        if (!dayAvailability || dayAvailability.hours === 0) continue;

        let slotsForThisDay = Math.floor((dayAvailability.hours * 60) / BLOCK_DURATION_MINUTES);
        let slotsFilledToday = 0;

        // Tenta preencher os slots do dia
        let attempts = 0;
        while (slotsFilledToday < slotsForThisDay && attempts < disciplines.length) {
            // Itera sobre as disciplinas (já ordenadas por importância)
            for (const discipline of disciplines) {
                if (slotsFilledToday >= slotsForThisDay) break;

                // Verifica se essa disciplina ainda precisa de blocos
                if (blocksPlacedPerDiscipline[discipline.id] < idealBlocksPerDiscipline[discipline.id]) {
                    const blockDate = new Date(weekStart);
                    blockDate.setDate(blockDate.getDate() + i);

                    finalBlocks.push({
                        userId: userId,
                        planId: planId,
                        disciplineId: discipline.id,
                        disciplineName: discipline.name,
                        durationMinutes: BLOCK_DURATION_MINUTES,
                        studyType: "theory", // Tipo padrão
                        date: admin.firestore.Timestamp.fromDate(blockDate),
                    });
                    blocksPlacedPerDiscipline[discipline.id]++;
                    slotsFilledToday++;
                }
            }
            attempts++;
        }
      }
      functions.logger.info(`Total de blocos a serem criados: ${finalBlocks.length}`);


      // 6. Salvar no Firestore
      const batch = db.batch();
      const blocksRef = db.collection("users").doc(userId).collection("scheduled_blocks");
      
      // Deleta os blocos antigos da semana
      const oldBlocksQuery = blocksRef
        .where("date", ">=", admin.firestore.Timestamp.fromDate(weekStart))
        .where("date", "<=", admin.firestore.Timestamp.fromDate(weekEnd));
      const oldBlocksSnap = await oldBlocksQuery.get();
      functions.logger.info(`Encontrados ${oldBlocksSnap.size} blocos antigos para deletar.`);
      oldBlocksSnap.forEach((doc) => batch.delete(doc.ref));

      // Adiciona os novos blocos
      finalBlocks.forEach((block) => {
        const newDocRef = blocksRef.doc(); // Cria uma referência com ID automático
        batch.set(newDocRef, block);
      });

      await batch.commit();
      functions.logger.info("Batch commit concluído com sucesso.");

      return { success: true, blocksCreated: finalBlocks.length };

    } catch (error: any) {
      functions.logger.error("Erro ao replanejar semana: ", error);
      if (error instanceof functions.https.HttpsError) {
        throw error;
      }
      throw new functions.https.HttpsError("internal", "Falha ao gerar o planejamento.", error.message);
    }
  });

    