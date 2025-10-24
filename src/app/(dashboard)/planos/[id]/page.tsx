// src/app/(dashboard)/planos/[id]/page.tsx
"use client";

import { useEffect, useState } from "react";
import { useAuth } from "@/contexts/auth-context";
import { db } from "@/lib/firebase/config";
import { doc, getDoc } from "firebase/firestore";
import { StudyPlan } from "@/types/types"; // Reutilizando nosso tipo
import { useParams } from "next/navigation";
import { Loader2, Calendar } from "lucide-react";
import { Skeleton } from "@/components/ui/skeleton";
import { format } from "date-fns";
import { ptBR } from "date-fns/locale";

// Esta página é para os detalhes de UM plano (tela 08.15.08.jpg)
export default function PlanoDetalhePage() {
  const { currentUser } = useAuth();
  const params = useParams(); // Hook do Next.js para pegar parâmetros da URL
  const [plan, setPlan] = useState<StudyPlan | null>(null);
  const [loading, setLoading] = useState(true);
  
  // O 'id' vem do nome da pasta: [id]
  const { id: planId } = params; 

  useEffect(() => {
    if (!currentUser || !planId) return;

    const fetchPlan = async () => {
      setLoading(true);
      try {
        // Referência direta ao documento do plano
        const planDocRef = doc(db, "users", currentUser.uid, "plans", planId as string);
        const docSnap = await getDoc(planDocRef);

        if (docSnap.exists()) {
          setPlan({ id: docSnap.id, ...docSnap.data() } as StudyPlan);
        } else {
          console.error("Plano não encontrado!");
          // Você pode redirecionar ou mostrar uma página "Não Encontrado"
        }
      } catch (error) {
        console.error("Erro ao buscar plano:", error);
      } finally {
        setLoading(false);
      }
    };

    fetchPlan();
  }, [currentUser, planId]);

  if (loading) {
    return <DashboardSkeleton />; // Mostra um skeleton enquanto carrega
  }

  if (!plan) {
    return <div>Plano não encontrado.</div>;
  }

  // Formata a data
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
          {/* Aqui entrarão os botões de "Adicionar Disciplina", "Editar", "Excluir" */}
          <button className="px-4 py-2 bg-primary text-primary-foreground rounded-lg">
            + Nova Disciplina
          </button>
        </div>
      </div>

      {/* KPIs (Resumo de Progresso) */}
      <div className="grid grid-cols-3 gap-4 mb-8">
        <div className="p-4 bg-background rounded-lg shadow">
          <h3 className="text-sm font-medium text-muted-foreground">Horas Estudadas</h3>
          <p className="text-2xl font-bold">0h 00m</p>
        </div>
        <div className="p-4 bg-background rounded-lg shadow">
          <h3 className="text-sm font-medium text-muted-foreground">Tópicos Concluídos</h3>
          <p className="text-2xl font-bold">
            {plan.summary_stats.completedTopics} / {plan.summary_stats.totalTopics}
          </p>
        </div>
        <div className="p-4 bg-background rounded-lg shadow">
          <h3 className="text-sm font-medium text-muted-foreground">Disciplinas</h3>
          <p className="text-2xl font-bold">{plan.summary_stats.totalDisciplines}</p>
        </div>
      </div>

      {/* Lista de Disciplinas (Próximo passo) */}
      <div>
        <h2 className="text-2xl font-semibold mb-4">Disciplinas</h2>
        <div className="p-8 text-center bg-background rounded-lg shadow">
          <p className="text-muted-foreground">
            Em breve: A lista de disciplinas deste plano aparecerá aqui.
          </p>
        </div>
      </div>
    </div>
  );
}


// Componente Skeleton para esta página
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