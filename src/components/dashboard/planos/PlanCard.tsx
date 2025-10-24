// src/components/dashboard/planos/PlanCard.tsx
"use client";

import Link from "next/link";
import { StudyPlan } from "@/types/types";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Calendar, BookOpenCheck, ListTodo, Users } from "lucide-react";
import { format } from "date-fns";
import { ptBR } from "date-fns/locale";

type PlanCardProps = {
  plan: StudyPlan;
};

export function PlanCard({ plan }: PlanCardProps) {
  
  const formattedDate = plan.targetDate
    ? format(plan.targetDate.toDate(), "dd 'de' MMM, yyyy", { locale: ptBR })
    : "Sem data";

  return (
    <Link href={`/planos/${plan.id}`} passHref>
      <Card className="h-48 flex flex-col justify-between hover:shadow-lg transition-shadow duration-300">
        <CardHeader className="pb-2">
          {/* Você pode adicionar a Imagem (plan.imageUrl) aqui no futuro */}
          <CardTitle className="text-xl font-headline truncate">{plan.name}</CardTitle>
          <CardDescription className="flex items-center gap-2 text-sm">
             <Calendar className="h-4 w-4" />
             {formattedDate}
          </CardDescription>
        </CardHeader>
        <CardContent>
          {/* Usando as estatísticas do plano */}
          <div className="flex justify-between text-sm text-muted-foreground">
             <div className="flex items-center gap-1.5" title="Disciplinas">
                <BookOpenCheck className="h-4 w-4" />
                <span>{plan.summary_stats.totalDisciplines || 0}</span>
             </div>
             <div className="flex items-center gap-1.5" title="Tópicos">
                <ListTodo className="h-4 w-4" />
                <span>{plan.summary_stats.totalTopics || 0}</span>
             </div>
             {/* <div className="flex items-center gap-1.5" title="Cargos">
                <Users className="h-4 w-4" />
                <span>{plan.summary_stats.totalCargos || 0}</span>
             </div> */}
          </div>
        </CardContent>
      </Card>
    </Link>
  );
}