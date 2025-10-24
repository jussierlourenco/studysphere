// src/app/(dashboard)/planejamento/page.tsx
"use client";

import { useState, useEffect } from "react";
import { useAuth } from "@/contexts/auth-context";
import { db } from "@/lib/firebase/config";
import { collection, query, where, onSnapshot } from "firebase/firestore";
import { ScheduledBlock } from "@/types/types";
import {
  startOfWeek,
  endOfWeek,
  addWeeks,
  subWeeks,
  format,
} from "date-fns";
import { ptBR } from "date-fns/locale";
import { ChevronLeft, ChevronRight, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { WeekGrid } from "@/components/dashboard/planejamento/WeekGrid";
import { functions } from "@/lib/firebase/config";
import { httpsCallable } from "firebase/functions";
import { useToast } from "@/hooks/use-toast";

// !! IMPORTANTE: Substitua este ID pelo ID de um plano real
const DUMMY_PLAN_ID = "vK3bHnBn0Ua0edMtJ10R";

export default function PlanejamentoPage() {
  // --- Adicionado console.log inicial ---
  console.log("--- PlanejamentoPage Component RENDERED ---");

  const { currentUser } = useAuth();
  const [blocks, setBlocks] = useState<ScheduledBlock[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadingReplan, setLoadingReplan] = useState(false);
  const [currentDate, setCurrentDate] = useState(new Date());

  const { toast } = useToast();

  const weekStart = startOfWeek(currentDate, { locale: ptBR });
  const weekEnd = endOfWeek(currentDate, { locale: ptBR });

  useEffect(() => {
    // --- Adicionados console.logs para debug ---
    console.log("Planejamento useEffect - Iniciando..."); // LOG 1
    if (!currentUser) {
      console.log("Planejamento useEffect - currentUser é null, saindo."); // LOG 2
      setLoading(false); // Garante que loading pare se não houver usuário
      setBlocks([]); // Limpa blocos se o usuário deslogar
      return;
    }

    console.log(
      "Planejamento useEffect - Buscando blocos para:",
      currentUser.uid,
      "Semana:",
      weekStart
    ); // LOG 3
    setLoading(true); // Começa a carregar os dados

    const blocksRef = collection(db, "users", currentUser.uid, "scheduled_blocks");
    const q = query(
      blocksRef,
      where("date", ">=", weekStart),
      where("date", "<=", weekEnd)
    );

    const unsubscribe = onSnapshot(
      q,
      (snapshot) => {
        console.log(
          "Planejamento useEffect - onSnapshot RECEBEU dados:",
          snapshot.docs.length,
          "documentos"
        ); // LOG 4
        const blocksData: ScheduledBlock[] = [];
        snapshot.forEach((doc) => {
          // Garante que 'date' seja convertido corretamente se necessário
          const data = doc.data();
          if (data.date && typeof data.date.toDate === 'function') { // Checa se é um Timestamp do Firestore
             blocksData.push({ id: doc.id, ...data, date: data.date } as ScheduledBlock);
          } else {
             console.warn("Documento com formato de data inesperado:", doc.id, data);
          }
        });
        setBlocks(blocksData);
        setLoading(false); // Terminou de carregar
      },
      (error) => {
        console.error("Planejamento useEffect - Erro no onSnapshot: ", error); // LOG 5
        setLoading(false); // Terminou de carregar (com erro)
      }
    );

    // Limpa o listener ao desmontar ou re-executar
    return () => {
      console.log("Planejamento useEffect - Limpando listener."); // LOG 6
      unsubscribe();
    };
    // Array de dependências: Re-executa se o usuário ou a data (semana) mudar
  }, [currentUser, currentDate]);

  const goToPreviousWeek = () => setCurrentDate(subWeeks(currentDate, 1));
  const goToNextWeek = () => setCurrentDate(addWeeks(currentDate, 1));

  const headerTitle = format(currentDate, "MMMM, yyyy", { locale: ptBR });

  const handleReplan = async () => {
    if (!currentUser) return;

    if (DUMMY_PLAN_ID === "SEU_PLAN_ID_DE_TESTE") {
      toast({
        title: "Erro de Configuração",
        description: "Substitua o DUMMY_PLAN_ID no código.",
        variant: "destructive",
      });
      return;
    }

    const dummyAvailability = [
      { day: 0, hours: 0 }, { day: 1, hours: 4 }, { day: 2, hours: 0 },
      { day: 3, hours: 3 }, { day: 4, hours: 0 }, { day: 5, hours: 4 },
      { day: 6, hours: 0 },
    ];

    setLoadingReplan(true);
    try {
      const regenerateWeek = httpsCallable(functions, "regenerateWeek");
      const result = await regenerateWeek({
        planId: DUMMY_PLAN_ID,
        weekStartDateString: weekStart.toISOString(),
        availability: dummyAvailability,
      });

      console.log("Resultado da Cloud Function:", result.data);
      toast({
        title: "Sucesso!",
        description: `Planejamento gerado com ${ (result.data as any)?.blocksCreated || 0 } blocos.`,
      });
    } catch (error: any) {
      console.error("Erro ao chamar 'regenerateWeek': ", error);
      toast({
        title: "Erro ao replanejar",
        description: error.message || "Ocorreu um erro desconhecido.",
        variant: "destructive",
      });
    } finally {
      setLoadingReplan(false);
    }
  };

  return (
    <div className="w-full h-full flex flex-col">
      {/* 1. Cabeçalho */}
      <div className="flex justify-between items-center mb-6">
        {/* Navegação da Semana */}
        <div className="flex items-center gap-2">
          <Button variant="outline" size="icon" onClick={goToPreviousWeek}>
            <ChevronLeft className="h-4 w-4" />
          </Button>
          <h2 className="text-xl font-semibold capitalize w-36 text-center">
            {headerTitle}
          </h2>
          <Button variant="outline" size="icon" onClick={goToNextWeek}>
            <ChevronRight className="h-4 w-4" />
          </Button>
        </div>

        {/* Botões de Ação */}
        <div className="flex gap-2">
          <Button variant="destructive" disabled>
            Remover
          </Button>
          {/* Botão Replanejar agora corretamente habilitado/desabilitado */}
          <Button onClick={handleReplan} disabled={loadingReplan || loading}>
            {loadingReplan && (
              <Loader2 className="mr-2 h-4 w-4 animate-spin" />
            )}
            Replanejar
          </Button>
        </div>
      </div>

      {/* 2. O Grid da Semana */}
      {loading ? (
        // Um skeleton mais representativo para o grid
        <div className="flex-1 grid grid-cols-7 gap-2 h-full overflow-hidden">
            {Array.from({length: 7}).map((_, i) => (
                <div key={i} className="flex flex-col bg-background rounded-lg shadow-sm">
                    <Skeleton className="h-20 w-full rounded-t-lg"/>
                    <div className="flex-1 p-2 space-y-2 overflow-y-auto">
                        <Skeleton className="h-16 w-full"/>
                        <Skeleton className="h-16 w-full"/>
                    </div>
                </div>
            ))}
        </div>
      ) : (
        <WeekGrid weekStart={weekStart} blocks={blocks} />
      )}
    </div>
  );
}