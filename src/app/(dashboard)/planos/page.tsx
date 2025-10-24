// src/app/(dashboard)/planos/page.tsx
"use client";

import { useState, useEffect } from "react";
import { useAuth } from "@/contexts/auth-context";
import { db } from "@/lib/firebase/config";
import { collection, query, where, onSnapshot, orderBy } from "firebase/firestore";
import { StudyPlan } from "@/types/types";
import { CreatePlanDialog } from "@/components/dashboard/planos/CreatePlanDialog";
import { PlanCard } from "@/components/dashboard/planos/PlanCard";
import { Skeleton } from "@/components/ui/skeleton";
import { Logo } from "@/components/icons/logo";

export default function PlanosPage() {
  const { currentUser } = useAuth();
  const [plans, setPlans] = useState<StudyPlan[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!currentUser) {
      setLoading(false);
      return; // Usuário não está logado, não busca nada
    }

    setLoading(true);
    
    // Referência para a subcoleção de planos do usuário
    const plansCollectionRef = collection(db, "users", currentUser.uid, "plans");
    
    // Query para ordenar os planos por data de criação
    const q = query(plansCollectionRef, orderBy("createdAt", "desc"));

    // O onSnapshot "escuta" em tempo real
    const unsubscribe = onSnapshot(q, (querySnapshot) => {
      const plansData: StudyPlan[] = [];
      querySnapshot.forEach((doc) => {
        // Combina o ID do documento com os dados (doc.data())
        plansData.push({ id: doc.id, ...doc.data() } as StudyPlan);
      });
      setPlans(plansData);
      setLoading(false);
    }, (error) => {
      console.error("Erro ao buscar planos: ", error);
      setLoading(false);
    });

    // Limpa o "ouvinte" quando o componente desmonta
    return () => unsubscribe();

  }, [currentUser]); // Dependência: re-executa se o usuário mudar

  return (
    <div className="w-full">
      <h1 className="text-3xl font-bold mb-6">Planos de Estudo</h1>

      {loading && (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
          {/* Skeleton Loaders */}
          <Skeleton className="h-48 w-full" />
          <Skeleton className="h-48 w-full" />
        </div>
      )}

      {!loading && (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
          {/* O Card de Criar é o primeiro item */}
          <CreatePlanDialog />

          {/* Lista dos planos existentes */}
          {plans.map((plan) => (
            <PlanCard key={plan.id} plan={plan} />
          ))}
        </div>
      )}

      {!loading && plans.length === 0 && (
         <div className="col-span-full mt-10 flex flex-col items-center text-center text-muted-foreground">
            <Logo className="w-16 h-16 opacity-30" />
            <h2 className="mt-4 text-xl font-semibold">Nenhum plano encontrado</h2>
            <p className="mt-2">Comece criando seu primeiro plano de estudos.</p>
         </div>
      )}
    </div>
  );
}
