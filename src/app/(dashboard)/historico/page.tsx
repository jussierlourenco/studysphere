// src/app/(dashboard)/historico/page.tsx
"use client";

import { useState, useEffect } from "react";
import { useAuth } from "@/contexts/auth-context";
import { db } from "@/lib/firebase/config";
import { collection, query, onSnapshot, orderBy } from "firebase/firestore";
import { StudySession } from "@/types/types";
import { SessionLoggerDialog } from "@/components/dashboard/historico/SessionLoggerDialog";
import { SessionHistoryItem } from "@/components/dashboard/historico/SessionHistoryItem";
import { Skeleton } from "@/components/ui/skeleton";
import { BookOpen } from "lucide-react";

export default function HistoricoPage() {
  const { currentUser } = useAuth();
  const [sessions, setSessions] = useState<StudySession[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!currentUser) {
      setLoading(false);
      return;
    }

    setLoading(true);
    const sessionsRef = collection(db, "users", currentUser.uid, "study_sessions");
    const q = query(sessionsRef, orderBy("date", "desc"));

    const unsubscribe = onSnapshot(q, (snapshot) => {
      const sessionsData: StudySession[] = snapshot.docs.map(doc => ({
        id: doc.id,
        ...doc.data()
      } as StudySession));
      setSessions(sessionsData);
      setLoading(false);
    }, (error) => {
      console.error("Erro ao buscar histórico: ", error);
      setLoading(false);
    });

    return () => unsubscribe();
  }, [currentUser]);

  return (
    <div className="w-full">
      <div className="flex justify-between items-center mb-6">
        <h1 className="text-3xl font-bold">Histórico de Estudos</h1>
        <SessionLoggerDialog />
      </div>

      <div className="space-y-4">
        {loading ? (
          <>
            <Skeleton className="h-24 w-full" />
            <Skeleton className="h-24 w-full" />
            <Skeleton className="h-24 w-full" />
          </>
        ) : sessions.length === 0 ? (
          <div className="text-center py-16 bg-background rounded-lg shadow">
            <BookOpen className="mx-auto h-12 w-12 text-muted-foreground" />
            <h3 className="mt-4 text-lg font-semibold">Nenhuma sessão registrada</h3>
            <p className="mt-2 text-sm text-muted-foreground">
              Clique em "Registrar Sessão" para adicionar seu primeiro registro de estudo.
            </p>
          </div>
        ) : (
          sessions.map(session => (
            <SessionHistoryItem key={session.id} session={session} />
          ))
        )}
      </div>
    </div>
  );
}
