// src/app/(dashboard)/page.tsx
"use client";

import { useEffect, useState } from "react";
import { useAuth } from "@/contexts/auth-context";
// Consolidação dos imports do Firebase
import { db, functions } from "@/lib/firebase/config"; 
import { httpsCallableFromURL } from "firebase/functions";
import { collection, query, limit, getDocs } from "firebase/firestore";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { Loader2, Clock, CheckCircle, ListTodo, BookOpenCheck } from "lucide-react";
import { useToast } from "@/hooks/use-toast";

// ... (Tipagem e Constantes) ...

// --- CONSTANTES ---
const DUMMY_PLAN_ID = "vK3bHnBn0Ua0edMtJ10R"; 
const STATS_FUNCTION_URL = "https://southamerica-east1-estudo-app-99ffc.cloudfunctions.net/getDashboardStats";

export default function HomePage() {
    const { currentUser } = useAuth();
    const { toast } = useToast();
    const [data, setData] = useState<HomeData | null>(null);
    const [loading, setLoading] = useState(true);
    const [progressPercent, setProgressPercent] = useState<number>(1); 

    useEffect(() => {
        if (!currentUser) {
            setLoading(false);
            return;
        }

        const fetchData = async () => {
            setLoading(true);
            try {
                // 1. CHAMA CLOUD FUNCTION (ESTATÍSTICAS)
                const getStats = httpsCallableFromURL(functions, STATS_FUNCTION_URL);
                const statsResult = await getStats({ planId: DUMMY_PLAN_ID }); 
                const statsData = statsResult.data as StatsData;

                // --- CORREÇÃO DE CONSULTA FIRESTORE: Mova a consulta direta para DENTRO do try/catch ---
                
                // 2. BUSCA PRÓXIMOS ITENS DE PLANEJAMENTO/REVISÃO
                const planningRef = collection(db, 'users', currentUser.uid, 'scheduled_blocks'); // CORRIGIDO PARA USAR scheduled_blocks
                const nextPlanningQuery = query(planningRef, limit(3)); 
                
                const planningSnapshot = await getDocs(nextPlanningQuery);
                const nextPlanning = planningSnapshot.docs.map(doc => ({
                    id: doc.id,
                    type: 'Estudo' as const,
                    discipline: doc.data().disciplineName || 'Disciplina Ex.',
                    topic: 'Tópico Ex.', 
                    duration: `${Math.floor(doc.data().durationMinutes / 60)}h ${doc.data().durationMinutes % 60}m`, // Usando dados reais
                }));

                // 3. BUSCA O PROGRESSO DO PLANO (Simplificado)
                const planRef = collection(db, 'users', currentUser.uid, 'plans');
                const planDoc = await getDocs(query(planRef, limit(1))); 
                let currentProgress = 1; 

                if (!planDoc.empty) {
                     const summary = planDoc.docs[0].data().summary_stats;
                     if (summary && summary.totalTopics > 0) {
                         currentProgress = Math.round((summary.completedTopics / summary.totalTopics) * 100);
                     }
                }
                
                setData({
                    stats: statsData,
                    nextPlanning: nextPlanning,
                    nextRevisions: nextPlanning.slice(0, 2), // Simula as revisões
                    progressPercent: currentProgress
                });
                setProgressPercent(currentProgress);

            } catch (error: any) {
                console.error("Erro CRÍTICO ao carregar dashboard:", error);
                toast({
                    title: "Erro de Servidor (500)",
                    description: "Falha ao processar dados. Verifique o console do servidor Next.js.",
                    variant: "destructive",
                });
            } finally {
                setLoading(false);
            }
        };

        fetchData();
    }, [currentUser]);
    
    // ... (restante do código - Mantido) ...

    return (
        // ... (Seu JSX) ...
    );
}