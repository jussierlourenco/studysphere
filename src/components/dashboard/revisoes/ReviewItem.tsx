// src/components/dashboard/revisoes/ReviewItem.tsx
"use client";

import Link from "next/link";
import { Review } from "@/types/types";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Check, X, Clock, AlertTriangle, Calendar } from "lucide-react";
import { format } from "date-fns";
import { ptBR } from "date-fns/locale";

type ReviewItemProps = {
  review: Review;
  // Ações que serão enviadas para o pai (page.tsx)
  onComplete: (reviewId: string) => void;
  onIgnore: (reviewId: string) => void;
};

// Funções utilitárias de estilo
const getStatusClasses = (status: Review['status']) => {
  switch (status) {
    case 'late':
      return { border: 'border-red-500', icon: <AlertTriangle className="h-4 w-4 text-red-500" /> };
    case 'completed':
      return { border: 'border-green-500', icon: <Check className="h-4 w-4 text-green-500" /> };
    case 'programmed':
    default:
      return { border: 'border-blue-500', icon: <Clock className="h-4 w-4 text-blue-500" /> };
  }
};


export function ReviewItem({ review, onComplete, onIgnore }: ReviewItemProps) {
  const { border, icon } = getStatusClasses(review.status);
  
  const formattedDueDate = format(review.dueDate.toDate(), "dd 'de' MMM", { locale: ptBR });
  const isActionable = review.status === 'programmed' || review.status === 'late';
  
  // URL para levar o usuário ao tópico
  const targetHref = `/planos/${review.planId}/disciplinas/${review.disciplineId}`;

  return (
    <Card className={`border-l-4 ${border} mb-3`}>
      <CardContent className="p-4 flex justify-between items-center">
        
        {/* Lado Esquerdo: Detalhes da Revisão */}
        <div className="flex items-start gap-4 flex-1">
          <div className="pt-1">{icon}</div> {/* Ícone de Status */}
          
          <div>
            <p className="text-base font-semibold truncate hover:underline">
               {/* Link para o tópico */}
               <Link href={targetHref}>
                 {review.topicName}
               </Link>
            </p>
            <p className="text-sm text-muted-foreground">
              {review.disciplineName} ({review.intervalDays} dias)
            </p>
            <div className="flex items-center text-xs text-muted-foreground mt-1">
                <Calendar className="h-3 w-3 mr-1" />
                Vencimento: {formattedDueDate}
            </div>
          </div>
        </div>
        
        {/* Lado Direito: Ações */}
        <div className="flex gap-2">
          {isActionable && (
            <>
              {/* Botão de Marcar como Concluído */}
              <Button 
                variant="outline" 
                size="icon" 
                onClick={() => onComplete(review.id)}
                className="text-green-600 hover:bg-green-50/50"
                title="Marcar como Concluído"
              >
                <Check className="h-5 w-5" />
              </Button>
              
              {/* Botão de Ignorar */}
              <Button 
                variant="outline" 
                size="icon" 
                onClick={() => onIgnore(review.id)}
                className="text-red-600 hover:bg-red-50/50"
                title="Ignorar Revisão"
              >
                <X className="h-5 w-5" />
              </Button>
            </>
          )}
          {!isActionable && (
            <span className="text-sm text-muted-foreground italic mr-2">
              {review.status === 'completed' ? 'Revisado' : 'Ignorado'}
            </span>
          )}
        </div>
      </CardContent>
    </Card>
  );
}
