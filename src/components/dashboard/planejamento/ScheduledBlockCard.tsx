// src/components/dashboard/planejamento/ScheduledBlockCard.tsx
"use client";

import { ScheduledBlock } from "@/types/types";
import { Card, CardContent } from "@/components/ui/card";
import { Book, Repeat, BarChart } from "lucide-react";
import Link from "next/link"; 

// Função para formatar minutos (MANTIDA)
function formatMinutes(minutes: number) {
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  return `${h}h ${m}m`;
}

// Mapeia o tipo de estudo para um ícone (MANTIDO)
const studyTypeIcons = {
  theory: <Book className="h-4 w-4" />,
  revision: <Repeat className="h-4 w-4" />,
  questions: <BarChart className="h-4 w-4" />,
};

// Mapeamento de Cores para o Peso de Pareto (1 a 5)
// Cores que representam a importância da disciplina
const paretoColors: { [key: number]: string } = {
  5: "border-red-500",    // Crítico (Alto Peso)
  4: "border-yellow-500", // Alto
  3: "border-green-500",  // Médio
  2: "border-blue-500",   // Baixo
  1: "border-indigo-300", // Muito Baixo
};


type ScheduledBlockCardProps = {
  block: ScheduledBlock;
};

export function ScheduledBlockCard({ block }: ScheduledBlockCardProps) {
  const duration = formatMinutes(block.durationMinutes);
  const icon = studyTypeIcons[block.studyType];
  
  // Usamos o peso para definir a cor
  const color = paretoColors[block.importanceWeight] || "border-gray-500"; 
  
  // URL de destino (Edital Verticalizado)
  const targetHref = `/planos/${block.planId}/disciplinas/${block.disciplineId}`;

  return (
    <Link href={targetHref} passHref>
      <Card 
        // Aplicamos a cor de Pareto aqui
        className={`border-l-4 ${color} 
                   cursor-pointer hover:shadow-md transition-shadow 
                   hover:scale-[1.02] duration-200 ease-in-out`}
      >
        <CardContent className="p-3">
          <div className="flex justify-between items-center mb-1">
            <span className="text-sm font-semibold truncate">
              {block.disciplineName}
            </span>
            {/* Adiciona o peso ao tooltip do ícone */}
            <span title={`Peso: ${block.importanceWeight}`} className="text-muted-foreground">
                {icon}
            </span>
          </div>
          <span className="text-xs text-muted-foreground">{duration}</span>
        </CardContent>
      </Card>
    </Link>
  );
}