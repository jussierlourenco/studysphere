// src/components/dashboard/edital/TopicItem.tsx
"use client";

import { Topic } from "@/types/types";
import { Checkbox } from "@/components/ui/checkbox";
import { useState } from "react";
import { db } from "@/lib/firebase/config";
import { doc, runTransaction, serverTimestamp, increment } from "firebase/firestore";
import { useAuth } from "@/contexts/auth-context";
import { useToast } from "@/hooks/use-toast";
import { Loader2 } from "lucide-react";

type TopicItemProps = {
  topic: Topic;
};

export function TopicItem({ topic }: TopicItemProps) {
  const { currentUser } = useAuth();
  const { toast } = useToast();
  const [isChecked, setIsChecked] = useState(topic.isCompleted);
  const [isUpdating, setIsUpdating] = useState(false);

  // Determina o valor que deve ser adicionado ou subtraído no contador
  // Se o checkbox está sendo MARCADO, o delta é 1. Se desmarcado, é -1.
  const delta = isChecked ? -1 : 1;
  const newCompletedState = !isChecked; // O novo estado que queremos

  const handleToggle = async () => {
    if (!currentUser || isUpdating) return;

    setIsUpdating(true);

    try {
      // 1. Referências aos documentos
      const topicDocRef = doc(
        db,
        "users", currentUser.uid,
        "plans", topic.planId,
        "disciplines", topic.disciplineId,
        "topics", topic.id
      );
      
      const disciplineDocRef = doc(
        db,
        "users", currentUser.uid,
        "plans", topic.planId,
        "disciplines", topic.disciplineId
      );

      // 2. Transação: Atualiza o tópico e o contador PAI
      await runTransaction(db, async (transaction) => {
        
        // a) Atualiza o próprio tópico
        transaction.update(topicDocRef, {
          isCompleted: newCompletedState,
          completedAt: newCompletedState ? serverTimestamp() : null, // Salva o timestamp se marcado
        });

        // b) Atualiza o contador de tópicos concluídos na disciplina PAI
        transaction.update(disciplineDocRef, {
          "summary_stats.completedTopics": increment(delta),
        });
      });

      // Se a transação for bem-sucedida, atualiza o estado local
      setIsChecked(newCompletedState);
      
      toast({
        title: newCompletedState ? "Tópico Concluído!" : "Reaberto para Revisão",
        description: `Progresso atualizado em ${topic.name}.`,
        duration: 3000
      });
      
    } catch (error) {
      console.error("Erro ao marcar tópico:", error);
      toast({
        title: "Erro na Atualização",
        description: "Falha ao salvar o progresso.",
        variant: "destructive"
      });
    } finally {
      setIsUpdating(false);
    }
  };

  return (
    <div 
      className={`
        flex items-center justify-between p-4 border-b transition-all
        ${isChecked ? 'bg-green-50/50 dark:bg-green-900/10' : 'hover:bg-muted/50'}
      `}
    >
      <div className="flex items-center gap-3 w-full">
        <Checkbox 
          id={topic.id}
          checked={isChecked}
          onCheckedChange={handleToggle} // Chama nossa transação
          disabled={isUpdating}
          className="h-5 w-5"
        />
        <label
          htmlFor={topic.id}
          className={`
            text-base font-medium leading-none peer-disabled:cursor-not-allowed peer-disabled:opacity-70
            ${isChecked ? 'line-through text-muted-foreground' : 'text-foreground'}
          `}
        >
          {topic.name}
        </label>
      </div>
      {isUpdating && <Loader2 className="h-4 w-4 animate-spin text-primary" />}
    </div>
  );
}
