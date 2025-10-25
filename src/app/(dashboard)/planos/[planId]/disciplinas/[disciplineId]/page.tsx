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

// Vamos criar estes componentes a seguir
// import { CreateTopicForm } from "@/components/dashboard/edital/CreateTopicForm";
// import { TopicItem } from "@/components/dashboard/edital/TopicItem";

export default function EditalVerticalizadoPage() {
  const { currentUser } = useAuth();
  const params = useParams();
  const [discipline, setDiscipline] = useState<Discipline | null>(null);
  const [topics, setTopics] = useState<Topic[]>([]);
  const [loading, setLoading] = useState(true);

  // Pegamos os dois IDs da URL
  const { planId, disciplineId } = params;

  useEffect(() => {
    if (!currentUser || !planId || !disciplineId) return;

    setLoading(true);

    // Caminho para o documento da disciplina
    const disciplineDocRef = doc(
      db,
      "users",
      currentUser.uid,
      "plans",
      planId as string,
      "disciplines",
      disciplineId as string
    );

    // 1. Busca os dados da disciplina (só uma vez)
    const fetchDiscipline = async () => {
      const docSnap = await getDoc(disciplineDocRef);
      if (docSnap.exists()) {
        setDiscipline({ id: docSnap.id, ...docSnap.data() } as Discipline);
      } else {
        console.error("Disciplina não encontrada!");
      }
    };
    fetchDiscipline();

    // 2. Busca os TÓPICOS (em tempo real)
    const topicsRef = collection(disciplineDocRef, "topics");
    const q = query(topicsRef, orderBy("createdAt", "asc")); // Ordena por criação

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

  // Calcula o progresso
  const progress =
    discipline.summary_stats.totalTopics > 0
      ? (discipline.summary_stats.completedTopics /
          discipline.summary_stats.totalTopics) *
        100
      : 0;

  return (
    <div className="w-full">
      {/* Cabeçalho "Breadcrumb" */}
      <div className="mb-4 text-sm text-muted-foreground">
        <Link href="/planos" className="hover:text-primary">
          Planos
        </Link>
        {" / "}
        <Link
          href={`/planos/${planId}`}
          className="hover:text-primary"
        >
          {discipline.planId} {/* (Idealmente, aqui teríamos o nome do plano) */}
        </Link>
      </div>

      {/* Cabeçalho da Disciplina */}
      <div className="flex justify-between items-start mb-6">
        <div>
          <h1 className="text-3xl font-bold">{discipline.name}</h1>
          <p className="text-muted-foreground mt-2">
            Peso (Importância): {discipline.importanceWeight}
          </p>
        </div>
        {/* <CreateTopicForm /> -- Vamos adicionar isso depois */}
        <Button>+ Novo Tópico</Button>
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
          <h2 className="text-xl font-semibold">Tópicos do Edital</h2>
        </div>
        <div className="flex flex-col">
          {topics.length === 0 && (
            <p className="p-4 text-center text-muted-foreground">
              Nenhum tópico adicionado ainda.
            </p>
          )}

          {/* {topics.map((topic) => (
            <TopicItem key={topic.id} topic={topic} />
          ))} */}
          
          {/* Placeholder por enquanto */}
          {topics.map((topic) => (
            <div key={topic.id} className="flex items-center gap-3 p-4 border-b">
              <input type="checkbox" checked={topic.isCompleted} readOnly />
              <span>{topic.name}</span>
            </div>
          ))}

        </div>
      </div>
    </div>
  );
}

// Skeleton para esta página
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
