// src/components/dashboard/planos/DisciplineCard.tsx
"use client";

import Link from "next/link";
import { PlanDiscipline } from "@/types/types";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { ListTodo, CheckSquare, Percent } from "lucide-react";

type DisciplineCardProps = {
  discipline: PlanDiscipline;
};

export function DisciplineCard({ discipline }: DisciplineCardProps) {
  
  const { summary_stats: stats } = discipline;
  const progress = (stats.totalTopics > 0) 
    ? Math.round((stats.completedTopics / stats.totalTopics) * 100)
    : 0;

  return (
    // Link para a página de detalhes da disciplina (Edital Verticalizado)
    <Link 
      href={`/planos/${discipline.planId}/disciplinas/${discipline.id}`} 
      passHref
    >
      <Card className="hover:shadow-md transition-shadow duration-300">
        <CardHeader className="pb-4">
          <CardTitle className="text-lg font-headline truncate">{discipline.name}</CardTitle>
          <CardDescription>Peso: {discipline.importanceWeight}</CardDescription>
        </CardHeader>
        <CardContent className="space-y-3">
          {/* Métricas da Disciplina */}
          <div className="flex justify-between text-sm text-muted-foreground">
             <div className="flex items-center gap-1.5" title="Total de Tópicos">
                <ListTodo className="h-4 w-4" />
                <span>{stats.totalTopics} Tópicos</span>
             </div>
             <div className="flex items-center gap-1.5" title="Concluídos">
                <CheckSquare className="h-4 w-4" />
                <span>{stats.completedTopics} Concluídos</span>
             </div>
          </div>
          
          {/* Barra de Progresso (simples) */}
          <div className="w-full bg-muted rounded-full h-2.5">
            <div 
              className="bg-primary h-2.5 rounded-full" 
              style={{ width: `${progress}%` }}
            ></div>
          </div>
          <span className="text-xs font-medium text-primary