// src/app/(dashboard)/planos/[planId]/page.tsx
"use client";

import { useEffect, useState } from "react";
import { useAuth } from "@/contexts/auth-context";
import { db } from "@/lib/firebase/config";
import {
  doc,
  getDoc,
  collection, // <--- ADICIONADO
  query, // <--- ADICIONADO
  orderBy, // <--- ADICIONADO
  onSnapshot, // <--- ADICIONADO
} from "firebase/firestore";
// CORREÇÃO 1: Importar 'Discipline' junto com 'StudyPlan'
import { StudyPlan, Discipline } from "@/types/types";
import { useParams } from "next/navigation";
// CORREÇÃO 2: Importar mais ícones
import { Loader2, Calendar, BookOpenCheck, ListTodo } from "lucide-react";
import { Skeleton } from "@/components/ui/skeleton";
import { format } from "date-fns";
import { ptBR } from "date-fns/locale";

// --- CORREÇÃO 3: Importar seus componentes de Disciplina ---
import { CreateDisciplineDialog } from "@/components/dashboard/planos/CreateDisciplineDialog";
import { DisciplineCard } from "@/components/dashboard/planos/DisciplineCard";

export default function PlanoDetalhePage() {
  const { currentUser } = useAuth();
  const params = useParams();
  const [plan, setPlan] = useState<StudyPlan | null>(null);
  // --- CORREÇÃO 4: Adicionar estado para as disciplinas ---
  const [disciplines, setDisciplines] = useState<Discipline[]>([]);
  const [loading, setLoading] = useState(true);

  const { planId } = params;

  useEffect(() => {
    if (!currentUser || !planId) return;

    setLoading(true);
    const planDocRef = doc(
      db,
      "users",
      currentUser.uid,
      "plans",
      planId as string
    );

    // 1. Busca os dados do plano (só uma vez)
    const fetchPlan = async () => {
      const docSnap = await getDoc(planDocRef);
      if (docSnap.exists()) {
        setPlan({ id: docSnap.id, ...docSnap.data() } as StudyPlan);
      } else {
        console.error("Plano não encontrado!");
      }
    };

    fetchPlan();

    // --- CORREÇÃO 5: Adicionar lógica para buscar disciplinas em tempo real ---
    const disciplinesRef = collection(planDocRef, "disciplines");
    const q = query(disciplinesRef, orderBy("createdAt", "desc"));

    const unsubscribe = onSnapshot(
      q,
      (snapshot) => {
        const disciplinesData: Discipline[] = [];
        snapshot.forEach((doc) => {
          disciplinesData.push({ id: doc.id, ...doc.data() } as Discipline);
        });
        setDisciplines(disciplinesData);
        setLoading(false); // Parar o loading SÓ DEPOIS que as disciplinas chegarem
      },
      (error) => {
        console.error("Erro ao buscar disciplinas: ", error);
        setLoading(false);
      }
    );

    return () => unsubscribe(); // Limpa o "ouvinte"
  }, [currentUser, planId]);

  if (loading) {
    return <DashboardSkeleton />;
  }

  if (!plan) {
    return <div>Plano não encontrado.</div>;
  }

  const formattedDate = plan.targetDate
    ? format(plan.targetDate.toDate(), "dd 'de' MMMM, yyyy", { locale: ptBR })
    : "Sem data";

  return (
    <div className="w-full">
      {/* Cabeçalho do Plano */}
      <div className="flex justify-between items-start mb-6">
        <div>
          <h1 className="text-3xl font-bold">{plan.name}</h1>
          <p className="flex items-center gap-2 text-muted-foreground mt-2">
            <Calendar className="h-4 w-4" />
            Data da Prova: {formattedDate}
          </p>
        </div>
        <div className="flex space-x-2">
          {/* --- CORREÇÃO 6: Substituir o botão pelo componente Dialog --- */}
          <CreateDisciplineDialog planId={plan.id} />
        </div>
      </div>

      {/* KPIs (Resumo de Progresso) */}
      {/* (Atualizado com melhores ícones e dados) */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-8">
        <div className="p-4 bg-background rounded-lg shadow">
          <h3 className="text-sm font-medium text-muted-foreground">
            Horas Estudadas
          </h3>
          <p className="text-2xl font-bold">0h 00m</p>
        </div>
        <div className="p-4 bg-background rounded-lg shadow flex items-center gap-4">
          <ListTodo className="h-8 w-8 text-primary" />
          <div>
            <h3 className="text-sm font-medium text-muted-foreground">Tópicos</h3>
            <p className="text-2xl font-bold">
              {plan.summary_stats.completedTopics || 0} /{" "}
              {plan.summary_stats.totalTopics || 0}
            </p>
          </div>
        </div>
        <div className="p-4 bg-background rounded-lg shadow flex items-center gap-4">
          <BookOpenCheck className="h-8 w-8 text-primary" />
          <div>
            <h3 className="text-sm font-medium text-muted-foreground">
              Disciplinas
            </h3>
            <p className="text-2xl font-bold">
              {plan.summary_stats.totalDisciplines || 0}
            </p>
          </div>
        </div>
      </div>

      {/* --- CORREÇÃO 7: Substituir o placeholder pela lista real --- */}
      <div>
        <h2 className="text-2xl font-semibold mb-4">Disciplinas</h2>

        {disciplines.length === 0 && (
          <div className="p-8 text-center bg-background rounded-lg shadow">
            <p className="text-muted-foreground">
              Nenhuma disciplina adicionada ainda.
            </p>
            <p className="text-muted-foreground text-sm">
              Clique em "+ Nova Disciplina" para começar.
            </p>
          </div>
        )}

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {disciplines.map((discipline) => (
            <DisciplineCard key={discipline.id} discipline={discipline} />
          ))}
        </div>
      </div>
    </div>
  );
}

// Componente Skeleton (sem mudanças)
function DashboardSkeleton() {
  return (
    <div className="w-full">
      <div className="flex justify-between items-start mb-6">
        <div>
          <Skeleton className="h-10 w-64" />
          <Skeleton className="h-4 w-48 mt-3" />
        </div>
        <Skeleton className="h-10 w-32" />
      </div>
      <div className="grid grid-cols-3 gap-4 mb-8">
        <Skeleton className="h-20 w-full" />
        <Skeleton className="h-20 w-full" />
        <Skeleton className="h-20 w-full" />
      </div>
      <div>
        <Skeleton className="h-8 w-40 mb-4" />
        <Skeleton className="h-24 w-full" />
      </div>
    </div>
  );
}
