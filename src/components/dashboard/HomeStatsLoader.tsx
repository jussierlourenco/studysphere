// src/components/dashboard/HomeStatsLoader.tsx
"use client";

import React, { useEffect, useState, useMemo } from 'react';
import { useAuth } from "@/contexts/auth-context";
import { functions } from "@/lib/firebase/config";
import { httpsCallableFromURL } from "firebase/functions";
import { Skeleton } from "@/components/ui/skeleton";
import { Loader2, Clock, CheckCircle, ListTodo, BookOpenCheck } from "lucide-react";
import { useToast } from "@/hooks/use-toast";

// --- TIPAGEM DE DADOS ---
type StatsData = {
    totalTimeHours: number;
    totalTimeMinutes: number;
    totalQuestionsAttempted: number;
    globalAccuracy: number;
    topErrorTopics: { name: string; errors: number }[];
};

// --- CONSTANTES (devem vir do seu page.tsx) ---
const STATS_FUNCTION_URL = "https://us-central1-estudo-app-99ffc.cloudfunctions.net/getDashboardStats";
const FIXED_PLAN_ID = "vK3bHnBn0Ua0edMtJ10R";

export function HomeStatsLoader({ children }: { children: (stats: StatsData) => React.ReactNode }) {
    const { currentUser } = useAuth();
    const { toast } = useToast();
    const [stats, setStats] = useState<StatsData | null>(null);
    const [loading, setLoading] = useState(true);

    useEffect(() => {
        if (!currentUser) {
            setLoading(false);
            return;
        }

        const fetchStats = async () => {
            setLoading(true);
            try {
                // CORREÇÃO: Usando a URL correta após a unificação de região
                const getStats = httpsCallableFromURL(functions, STATS_FUNCTION_URL);
                
                // Chamada de dados mais estável
                const statsResult = await getStats({ planId: FIXED_PLAN_ID, dateRangeStart: null, dateRangeEnd: null }); 
                
                setStats(statsResult.data as StatsData);
            } catch (error: any) {
                console.error("Erro CRÍTICO ao carregar dashboard:", error);
                toast({
                    title: "Erro de Conexão",
                    description: "Não foi possível carregar as estatísticas. Verifique sua rede.",
                    variant: "destructive",
                });
            } finally {
                setLoading(false);
            }
        };

        fetchStats();
    }, [currentUser]);

    if (loading) {
        // Retorna um esqueleto simples
        return <div className="grid grid-cols-4 gap-4"><Skeleton className="h-28 w-full" /><Skeleton className="h-28 w-full" /><Skeleton className="h-28 w-full" /><Skeleton className="h-28 w-full" /></div>;
    }
    
    if (!stats) {
        return <div className="text-center p-8 bg-card rounded-lg">Não foi possível carregar os dados.</div>;
    }

    return <>{children(stats)}</>;
}