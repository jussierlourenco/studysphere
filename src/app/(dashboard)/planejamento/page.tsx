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
import { AvailabilityConfigDialog, DailyAvailability } from "@/components/dashboard/planejamento/AvailabilityConfigDialog"; 

// !! IMPORTANTE: Substitua este ID pelo ID de um plano real
const DUMMY_PLAN_ID = "vK3bHnBn0Ua0edMtJ10R"; 

// --- ESTADO INICIAL PADRÃO ---
const DEFAULT_AVAILABILITY: DailyAvailability[] = [
    { day: 0, dayName: "Dom", hours: 6 }, // Domingo
    { day: 1, dayName: "Seg", hours: 4 }, // Segunda
    { day: 2, dayName: "Ter", hours: 4 }, // Terça
    { day: 3, dayName: "Qua", hours: 4 }, // Quarta
    { day: 4, dayName: "Qui", hours: 4 }, // Quinta
    { day: 5, dayName: "Sex", hours: 4 }, // Sexta
    { day: 6, dayName: "Sab", hours: 6 }, // Sábado
];

export default function PlanejamentoPage() {
  const { currentUser } = useAuth();
  const [blocks, setBlocks] = useState<ScheduledBlock[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadingReplan, setLoadingReplan] = useState(false);
  const [currentDate, setCurrentDate] = useState(new Date());
  
  // ESTADO DA DISPONIBILIDADE
  const [availability, setAvailability] = useState<DailyAvailability[]>(DEFAULT_AVAILABILITY);

  const { toast } = useToast();

  const weekStart = startOfWeek(currentDate, { locale: ptBR });
  const weekEnd = endOfWeek(currentDate, { locale: ptBR });

  // --- EFEITO 1: Carregar Disponibilidade do LocalStorage (Roda 1 vez) ---
  useEffect(() => {
      const saved = localStorage.getItem('study_availability');
      if (saved) {
          try {
             setAvailability(JSON.parse(saved));
          } catch(e) {
             console.error("Erro ao carregar disponibilidade do LocalStorage", e);
          }
      }
  }, []); 

  // --- EFEITO 2: Buscar Blocos do Firestore (Roda ao mudar user/date) ---
  useEffect(() => {
    if (!currentUser) {
        setLoading(false);
        return;
    }

    setLoading(true);
    const blocksRef = collection(db, "users", currentUser.uid, "scheduled_blocks");
    const q = query(
      blocksRef,
      where("date", ">=", weekStart),
      where("date", "<=", weekEnd)
    );

    const unsubscribe = onSnapshot(q, (snapshot) => {
        const blocksData: ScheduledBlock[] = [];
        snapshot.forEach((doc) => {
            const data = doc.data();
            if (data.date && typeof data.date.toDate === 'function') {
                blocksData.push({ id: doc.id, ...data, date: data.date } as ScheduledBlock);
            }
        });
        setBlocks(blocksData);
        setLoading(false);
    }, (error) => {
        console.error("Erro ao buscar blocos de planejamento: ", error);
        setLoading(false);
    });
    return () => unsubscribe();

  }, [currentUser, currentDate]); // Dependências

  const handleSaveAvailability = (newAvailability: DailyAvailability[]) => {
      setAvailability(newAvailability);
      localStorage.setItem('study_availability', JSON.stringify(newAvailability));
      toast({title: "Horas Salvas", description: "Disponibilidade atualizada para o próximo replanejamento."});
  };

  const goToPreviousWeek = () => setCurrentDate(subWeeks(currentDate, 1));
  const goToNextWeek = () => setCurrentDate(addWeeks(currentDate, 1));
  
  const handleReplan = async () => {
    if (!currentUser) return;

    // --- CORREÇÃO: Remover a verificação de placeholder que bloqueia o ID real ---
    if (DUMMY_PLAN_ID === "vK3bHnBn0Ua0edMtJ10R") {
        // Apenas um AVISO se for o placeholder, mas permitindo o teste (com um ID real)
        toast({ title: "Aviso", description: "Usando ID fixo para o planejamento.", variant: "default" });
    }

    const totalWeeklyHours = availability.reduce((sum, day) => sum + day.hours, 0);
    if (totalWeeklyHours === 0) {
       toast({ title: "Erro", description: "Defina pelo menos 1 hora para o planejamento funcionar.", variant: "destructive"});
       return;
    }

    setLoadingReplan(true);
    try {
      const regenerateWeek = httpsCallable(functions, "regenerateWeek");
      const result = await regenerateWeek({
        planId: DUMMY_PLAN_ID,
        weekStartDateString: weekStart.toISOString(),
        availability: availability, 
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
        description: error.message || "Ocorreu um erro desconhecido. Verifique os logs da Cloud Function.",
        variant: "destructive",
      });
    } finally {
      setLoadingReplan(false);
    }
  };

  return (
    <div className="w-full h-full flex flex-col">
      {/* ... (Estrutura do Return - Mantida) ... */}
      <div className="flex justify-between items-center mb-6">
        {/* Navegação da Semana */}
        <div className="flex items-center gap-2">
          <Button variant="outline" size="icon" onClick={goToPreviousWeek}>
            <ChevronLeft className="h-4 w-4" />
          </Button>
          <h2 className="text-xl font-semibold capitalize w-36 text-center">
            {format(weekStart, "dd MMM", { locale: ptBR })} - {format(weekEnd, "dd MMM", { locale: ptBR })}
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
          
          <AvailabilityConfigDialog 
              initialAvailability={availability}
              onSave={handleSaveAvailability}
          />
          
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