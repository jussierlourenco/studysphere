// src/components/dashboard/planejamento/WeekGrid.tsx
"use client";

import { ScheduledBlock } from "@/types/types";
import { format, addDays, isSameDay } from "date-fns";
import { ptBR } from "date-fns/locale";

// Vamos criar este componente já já
import { ScheduledBlockCard } from "./ScheduledBlockCard";

type WeekGridProps = {
  weekStart: Date;
  blocks: ScheduledBlock[];
};

export function WeekGrid({ weekStart, blocks }: WeekGridProps) {
  // Cria um array com os 7 dias da semana (Date objects)
  const days = Array.from({ length: 7 }).map((_, i) => addDays(weekStart, i));

  return (
    <div className="flex-1 grid grid-cols-7 gap-2 h-full overflow-hidden">
      {days.map((day) => {
        // Filtra os blocos que pertencem a ESTE dia
        const blocksForThisDay = blocks.filter((block) =>
          isSameDay(block.date.toDate(), day)
        );

        // Formata o cabeçalho da coluna (ex: "Seg, 20")
        const dayName = format(day, "EEE", { locale: ptBR });
        const dayNumber = format(day, "d");

        return (
          <div
            key={day.toISOString()}
            className="flex flex-col bg-background rounded-lg shadow-sm"
          >
            {/* Cabeçalho da Coluna do Dia */}
            <div className="p-3 border-b text-center">
              <p className="text-sm font-semibold uppercase">{dayName}</p>
              <p className="text-2xl font-bold">{dayNumber}</p>
            </div>

            {/* Lista de Blocos */}
            <div className="flex-1 p-2 space-y-2 overflow-y-auto">
              {blocksForThisDay.length === 0 && (
                <div className="text-center text-xs text-muted-foreground p-4">
                  -
                </div>
              )}
              
              {blocksForThisDay.map((block) => (
                <ScheduledBlockCard key={block.id} block={block} />
              ))}
            </div>
          </div>
        );
      })}
    </div>
  );
}