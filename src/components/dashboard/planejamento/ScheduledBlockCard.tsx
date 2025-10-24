// src/components/dashboard/planejamento/ScheduledBlockCard.tsx
"use client";

import { ScheduledBlock } from "@/types/types";
import { Card, CardContent } from "@/components/ui/card";
import { Book, Repeat, BarChart } from "lucide-react"; // Ícones para os tipos

// Função para formatar minutos (ex: 80 -> "1h 20m")
function formatMinutes(minutes: number) {
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  return `${h}h ${m}m`;
}

// Mapeia o tipo de estudo para um ícone
const studyTypeIcons = {
  theory: <Book className="h-4 w-4" />,
  revision: <Repeat className="h-4 w-4" />,
  questions: <BarChart className="h-4 w-4" />,
};

// Mapeia o tipo de estudo para uma cor de borda
const studyTypeColors = {
  theory: "border-blue-500",
  revision: "border-green-500",
  questions: "border-orange-500",
};

type ScheduledBlockCardProps = {
  block: ScheduledBlock;
};

export function ScheduledBlockCard({ block }: ScheduledBlockCardProps) {
  const duration = formatMinutes(block.durationMinutes);
  const icon = studyTypeIcons[block.studyType];
  const color = studyTypeColors[block.studyType];

  return (
    <Card className={`border-l-4 ${color}`}>
      <CardContent className="p-3">
        <div className="flex justify-between items-center mb-1">
          <span className="text-sm font-semibold truncate">
            {block.disciplineName}
          </span>
          {icon}
        </div>
        <span className="text-xs text-muted-foreground">{duration}</span>
      </CardContent>
    </Card>
  );
}