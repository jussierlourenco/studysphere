// src/app/(dashboard)/planos/[planId]/disciplinas/[disciplineId]/page.tsx
"use client";

import { useEffect, useState } from "react";
import { useAuth } from "@/contexts/auth-context";
import { db } from "@/lib/firebase/config";
import {
  doc,
  getDoc,
  collection,
  query,
  orderBy,
  onSnapshot,
} from "firebase/firestore";
import { Discipline, Topic } from "@/types/types";
import { useParams } from "next/navigation";
import { Loader2, BookOpenCheck, ListTodo } from "lucide-react";
import { Skeleton } from "@/components/ui/skeleton";
import Link from "next/link";
import { Button } from "@/components/ui/button";

// --- IMPORTS FINAIS: Substituindo os comentários ---
import { CreateTopicDialog } from "@/components/dashboard/edital/CreateTopicDialog"; 
import { TopicItem } from "@/components/dashboard/edital/TopicItem";
// ---------------------------------------------------

// Adicionei o estado para o nome do Plano para o Breadcrumb (já que a disciplina não tem essa info)
type PlanInfo = {
    name: string;
    id: string;
}

export default function EditalVerticalizadoPage() {
  const { currentUser } = useAuth();
  const params = useParams();
  const [discipline, setDiscipline] = useState<Discipline | null>(null);
  const [topics, setTopics] = useState<Topic[]>([]);
  const [loading, setLoading] = useState(true);
  const [planInfo, setPlanInfo] = useState<PlanInfo | null>(null); // Estado para o Breadcrumb

  // Pegamos os dois IDs da URL
  const { planId, disciplineId } = params;

  useEffect(() => {
    if (!currentUser || !planId || !disciplineId) {
        setLoading(false);
        return;
    }

    setLoading(true);

    // 1. Caminho para o documento da disciplina
    const disciplineDocRef = doc(
      db,
      "users",
      currentUser.uid,
      "plans",
      planId as string,
      "disciplines",
      disciplineId as string
    );
    
    // 2. Caminho para o documento do Plano (para o Breadcrumb)
    const planDocRef = doc(db, "users", currentUser.uid, "plans", planId as string);


    // A) Busca os dados do Plano (para o Breadcrumb)
    const fetchPlanInfo = async () => {
        const docSnap = await getDoc(planDocRef);
        if (docSnap.exists()) {
             setPlanInfo({ id: docSnap.id, name: docSnap.data().name } as PlanInfo);
        }
    };
    fetchPlanInfo();


    // B) Busca os dados da Disciplina
    const fetchDiscipline = async () => {
      const docSnap = await getDoc(disciplineDocRef);
      if (docSnap.exists()) {
        setDiscipline({ id: docSnap.id, ...docSnap.data() } as Discipline);
      } else {
        console.error("Disciplina não encontrada!");
      }
    };
    fetchDiscipline();


    // C) Busca os TÓPICOS (em tempo real)
    const topicsRef = collection(disciplineDocRef, "topics");
    const q = query(topicsRef, orderBy("createdAt", "asc"));

    const unsubscribe = onSnapshot(
      q,
      (snapshot) => {
        const topicsData: Topic[] = [];
        snapshot.forEach((doc) => {
          topicsData.push({ id: doc.id, ...doc.data() } as Topic);
        });
        setTopics(topicsData);
        setLoading(false);
      },
      (error) => {
        console.error("Erro ao buscar tópicos: ", error);
        setLoading(false);
      }
    );

    return () => unsubscribe();
  }, [currentUser, planId, disciplineId]);

  if (loading) {
    return <EditalSkeleton />;
  }

  if (!discipline) {
    return <div>Disciplina não encontrada.</div>;
  }

  // Calcula o progresso (LÓGICA MANTIDA)
  const progress =
    discipline.summary_stats.totalTopics > 0
      ? (discipline.summary_stats.completedTopics /
          discipline.summary_stats.totalTopics) *
        100
      : 0;

  return (
    <div className="w-full">
      {/* Cabeçalho "Breadcrumb" - CORRIGIDO */}
      <div className="mb-4 text-sm text-muted-foreground">
        <Link href="/planos" className="hover:text-primary">
          Planos
        </Link>
        {" / "}
        <Link
          href={`/planos/${planId}`}
          className="hover:text-primary font-medium"
        >
          {planInfo ? planInfo.name : "..."} {/* Nome do Plano */}
        </Link>
         {" / "}
         <span className="text-foreground">{discipline.name}</span> {/* Disciplina Atual */}
      </div>

      {/* Cabeçalho da Disciplina */}
      <div className="flex justify-between items-start mb-6">
        <div>
          <h1 className="text-3xl font-bold">{discipline.name}</h1>
          <p className="text-muted-foreground mt-2">
            Peso (Importância): {discipline.importanceWeight}
          </p>
        </div>
        
        {/* --- INTEGRAÇÃO DO MODAL DE CRIAÇÃO --- */}
        <CreateTopicDialog planId={planId as string} disciplineId={disciplineId as string} />
      </div>

      {/* Barra de Progresso Geral da Disciplina */}
      <div className="mb-8">
        <div className="flex justify-between text-sm text-muted-foreground mb-1">
          <span>Progresso</span>
          <span>{Math.round(progress)}%</span>
        </div>
        <div className="w-full bg-muted rounded-full h-2.5">
          <div
            className="bg-primary h-2.5 rounded-full"
            style={{ width: `${progress}%` }}
          />
        </div>
      </div>

      {/* Lista de Tópicos (O Edital) */}
      <div className="bg-background rounded-lg shadow">
        <div className="p-4 border-b">
          <h2 className="text-xl font-semibold">Tópicos do Edital ({topics.length})</h2>
        </div>
        <div className="flex flex-col">
          {topics.length === 0 && (
            <p className="p-8 text-center text-muted-foreground">
              Nenhum tópico no edital. Clique em "Adicionar Tópico" para começar.
            </p>
          )}

          {/* --- INTEGRAÇÃO DA LISTA DE TÓPICOS --- */}
          {topics.map((topic) => (
             <TopicItem key={topic.id} topic={topic} />
          ))}

        </div>
      </div>
    </div>
  );
}

// Componente Skeleton (mantido)
function EditalSkeleton() {
  return (
    <div className="w-full">
      <Skeleton className="h-4 w-48 mb-4" />
      <div className="flex justify-between items-start mb-6">
        <Skeleton className="h-10 w-64" />
        <Skeleton className="h-10 w-32" />
      </div>
      <div className="mb-8">
        <Skeleton className="h-4 w-24 mb-2" />
        <Skeleton className="h-2.5 w-full" />
      </div>
      <div className="bg-background rounded-lg shadow">
        <Skeleton className="h-14 w-full rounded-t-lg" />
        <Skeleton className="h-12 w-full" />
        <Skeleton className="h-12 w-full" />
        <Skeleton className="h-12 w-full rounded-b-lg" />
      </div>
    </div>
  );
}
