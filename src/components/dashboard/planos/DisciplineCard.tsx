// src/components/dashboard/planos/DisciplineCard.tsx
"use client";

import Link from "next/link";
// CORREÇÃO 1: Importar o tipo padronizado 'Discipline'
import { Discipline } from "@/types/types";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  CardDescription,
} from "@/components/ui/card";
// CORREÇÃO 2: Remover 'Percent' que não está sendo usado
import { ListTodo, CheckSquare } from "lucide-react";

type DisciplineCardProps = {
  // CORREÇÃO 3: Usar o tipo 'Discipline'
  discipline: Discipline;
};

export function DisciplineCard({ discipline }: DisciplineCardProps) {
  const { summary_stats: stats } = discipline;
  const progress =
    stats.totalTopics > 0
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
          <CardTitle className="text-lg font-headline truncate">
            {discipline.name}
          </CardTitle>
          <CardDescription>
            Peso: {discipline.importanceWeight}
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-3">
          {/* Métricas da Disciplina */}
          <div className="flex justify-between text-sm text-muted-foreground">
            <div className="flex items-center gap-1.5" title="Total de Tópicos">
              <ListTodo className="h-4 w-4" />
              {/* Adicionado '|| 0' por segurança */}
              <span>{stats.totalTopics || 0} Tópicos</span>
            </div>
            <div className="flex items-center gap-1.5" title="Concluídos">
              <CheckSquare className="h-4 w-4" />
              <span>{stats.completedTopics || 0} Concluídos</span>
            </div>
          </div>

          {/* Barra de Progresso (simples) */}
          <div className="w-full bg-muted rounded-full h-2.5">
            <div
              className="bg-primary h-2.5 rounded-full"
              style={{ width: `${progress}%` }}
            ></div>
          </div>
          {/* CORREÇÃO 4: Fechar a tag span e adicionar conteúdo */}
          <span className="text-xs font-medium text-primary">
            {progress}% Concluído
          </span>
        </CardContent>
      </Card>
    </Link>
  );
}