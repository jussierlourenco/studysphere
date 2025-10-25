// src/components/dashboard/historico/SessionHistoryItem.tsx
"use client";

import { StudySession } from "@/types/types";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { format } from "date-fns";
import { ptBR } from "date-fns/locale";
import { Clock, Book, HelpCircle, BarChart } from "lucide-react";

type SessionHistoryItemProps = {
  session: StudySession;
};

// Mapeia o tipo de estudo para um ícone
const studyTypeIcons: { [key in StudySession['studyType']]: React.ReactElement } = {
  theory: <Book className="h-4 w-4" />,
  reading: <Book className="h-4 w-4" />,
  revision: <Clock className="h-4 w-4" />,
  questions: <HelpCircle className="h-4 w-4" />,
};

// Formata segundos para hh:mm:ss
function formatDuration(seconds: number) {
  const h = Math.floor(seconds / 3600);
  const m = Math.floor((seconds % 3600) / 60);
  const s = Math.floor(seconds % 60);
  return [
    h > 0 ? `${h}h` : null,
    m > 0 ? `${m}m` : null,
    s > 0 ? `${s}s` : null,
  ].filter(Boolean).join(' ');
}


export function SessionHistoryItem({ session }: SessionHistoryItemProps) {
  // FIX: Check if session.date exists before calling toDate()
  const formattedDate = session.date 
    ? format(session.date.toDate(), "dd 'de' MMM, yyyy 'às' HH:mm", { locale: ptBR })
    : "Processando...";
    
  const duration = formatDuration(session.durationSeconds);
  const performance = session.questionsAttempted > 0 
    ? ((session.questionsCorrect / session.questionsAttempted) * 100).toFixed(0)
    : null;

  return (
    <Card className="shadow-sm hover:shadow-md transition-shadow">
      <CardHeader>
        <CardTitle className="text-lg">{session.disciplineName}</CardTitle>
        <CardDescription>{formattedDate}</CardDescription>
      </CardHeader>
      <CardContent className="flex justify-between items-center text-sm">
        <div className="flex items-center gap-4 text-muted-foreground">
           <div className="flex items-center gap-1.5" title="Tipo de Estudo">
            {studyTypeIcons[session.studyType]}
            <span className="capitalize">{session.studyType}</span>
           </div>
           <div className="flex items-center gap-1.5" title="Duração">
            <Clock className="h-4 w-4" />
            <span>{duration}</span>
           </div>
        </div>
        
        {performance !== null && (
          <div className="flex items-center gap-1.5 text-primary" title="Desempenho em Questões">
            <BarChart className="h-4 w-4" />
            <span className="font-semibold">{performance}%</span>
            <span className="text-xs text-muted-foreground">({session.questionsCorrect}/{session.questionsAttempted})</span>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
