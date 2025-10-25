// src/app/(dashboard)/revisoes/page.tsx
"use client";

import { useState, useEffect } from "react";
import { useAuth } from "@/contexts/auth-context";
import { db } from "@/lib/firebase/config";
import { collection, query, onSnapshot, updateDoc, doc, serverTimestamp, orderBy } from "firebase/firestore";
import { Review } from "@/types/types";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { ReviewItem } from "@/components/dashboard/revisoes/ReviewItem";
import { Skeleton } from "@/components/ui/skeleton";
import { useToast } from "@/hooks/use-toast";

type TabStatus = 'programmed' | 'late' | 'completed' | 'ignored';

export default function RevisoesPage() {
  const { currentUser } = useAuth();
  const { toast } = useToast();
  const [currentTab, setCurrentTab] = useState<TabStatus>('programmed');
  const [reviews, setReviews] = useState<Review[]>([]);
  const [loading, setLoading] = useState(true);

  // 1. Busca os dados (Listener em tempo real)
  useEffect(() => {
    if (!currentUser) {
      setLoading(false);
      return;
    }

    setLoading(true);
    const reviewsRef = collection(db, "users", currentUser.uid, "reviews");
    
    // Consulta inicial que será filtrada no frontend
    const q = query(reviewsRef, orderBy('dueDate', 'asc'));

    const unsubscribe = onSnapshot(q, (snapshot) => {
      const allReviews: Review[] = [];
      const today = new Date();

      snapshot.forEach((doc) => {
        const review = { id: doc.id, ...doc.data() } as Review;
        
        // Lógica para determinar o status 'late' no frontend
        if (review.status === 'programmed' && review.dueDate.toDate() < today) {
          review.status = 'late'; // Sobrescreve o status para fins de UI
        }
        
        allReviews.push(review);
      });
      
      setReviews(allReviews);
      setLoading(false);
    }, (error) => {
      console.error("Erro ao buscar revisões: ", error);
      setLoading(false);
    });

    return () => unsubscribe();
  }, [currentUser]);

  // Filtra as revisões para a aba atual
  const filteredReviews = reviews.filter(r => r.status === currentTab);
  
  // 2. Lógica de Ação (Completar ou Ignorar)
  const handleReviewAction = async (reviewId: string, newStatus: 'completed' | 'ignored') => {
    if (!currentUser) return;

    try {
      const reviewDocRef = doc(db, "users", currentUser.uid, "reviews", reviewId);
      
      await updateDoc(reviewDocRef, {
        status: newStatus,
        completedAt: newStatus === 'completed' ? serverTimestamp() : null,
      });

      // Se completou, o ideal seria chamar uma Cloud Function para AGENDAR A PRÓXIMA REVISÃO (V2)
      // Ex: await httpsCallable(functions, "scheduleNextReview")({ reviewId });

      toast({
        title: newStatus === 'completed' ? "Revisão Concluída!" : "Revisão Ignorada",
        description: `O status da revisão foi atualizado.`,
        duration: 3000
      });
    } catch (error) {
      toast({ title: "Erro", description: "Falha ao atualizar a revisão.", variant: "destructive" });
      console.error("Erro na ação de revisão:", error);
    }
  };


  return (
    <div className="w-full">
      <h1 className="text-3xl font-bold mb-6">Módulo de Revisões (SRS)</h1>

      <Tabs defaultValue="programmed" onValueChange={(value) => setCurrentTab(value as TabStatus)}>
        <TabsList className="grid w-full grid-cols-4 sticky top-0 bg-background z-10">
          <TabsTrigger value="programmed">Programadas</TabsTrigger>
          <TabsTrigger value="late">Atrasadas ({reviews.filter(r => r.status === 'late').length})</TabsTrigger>
          <TabsTrigger value="completed">Concluídas</TabsTrigger>
          <TabsTrigger value="ignored">Ignoradas</TabsTrigger>
        </TabsList>
        
        <div className="py-4">
          {loading ? (
            <div className="space-y-4">
              <Skeleton className="h-20 w-full" />
              <Skeleton className="h-20 w-full" />
              <Skeleton className="h-20 w-full" />
            </div>
          ) : filteredReviews.length === 0 ? (
            <div className="p-8 text-center text-muted-foreground bg-background rounded-lg shadow">
              <p>Nenhuma revisão {currentTab} encontrada.</p>
              {currentTab === 'programmed' && <p className="text-sm mt-2">As revisões aparecerão aqui após você registrar seus estudos.</p>}
            </div>
          ) : (
            <TabsContent value={currentTab} className="mt-0">
              {filteredReviews.map(review => (
                <ReviewItem 
                  key={review.id} 
                  review={review}
                  onComplete={(id) => handleReviewAction(id, 'completed')}
                  onIgnore={(id) => handleReviewAction(id, 'ignored')}
                />
              ))}
            </TabsContent>
          )}
        </div>
      </Tabs>
    </div>
  );
}
