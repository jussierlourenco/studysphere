// src/app/(dashboard)/page.tsx
"use client";

import { useEffect, useState } from "react";
import { useAuth } from "@/contexts/auth-context";
import { db, functions } from "@/lib/firebase/config"; 
import { httpsCallableFromURL } from "firebase/functions";
import { collection, query, limit, getDocs } from "firebase/firestore";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { Loader2, Clock, CheckCircle, ListTodo, BookOpenCheck } from "lucide-react";
import { useToast } from "@/hooks/use-toast";

// --- TIPAGEM DE DADOS (Movida para o topo para evitar erros de compilação) ---

type StatsData = {
    totalTimeHours: number;
    totalTimeMinutes: number;
    totalQuestionsAttempted: number;
    globalAccuracy: number;
    topErrorTopics: { name: string; errors: number }[];
};

type ScheduleItem = {
    id: string;
    type: 'Revisão' | 'Estudo';
    discipline: string;
    topic: string;
    duration: string;
};

type HomeData = {
    stats: StatsData;
    nextPlanning: ScheduleItem[];
    nextRevisions: ScheduleItem[];
    progressPercent: number;
};
// --- FIM DA TIPAGEM ---


// --- CONSTANTES ---
// A URL que o seu deploy de sucesso agora usa (southamerica-east1)
const STATS_FUNCTION_URL = "https://southamerica-east1-estudo-app-99ffc.cloudfunctions.net/getDashboardStats";
const FIXED_PLAN_ID = "vK3bHnBn0Ua0edMtJ10R"; 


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
                const statsResult = await getStats({ planId: FIXED_PLAN_ID }); 
                const statsData = statsResult.data as StatsData;

                // 2. BUSCA PRÓXIMOS ITENS DE PLANEJAMENTO/REVISÃO (simplificado)
                const planningRef = collection(db, 'users', currentUser.uid, 'scheduled_blocks'); 
                const nextPlanningQuery = query(planningRef, limit(3)); 
                
                const planningSnapshot = await getDocs(nextPlanningQuery);
                const nextPlanning = planningSnapshot.docs.map(doc => ({
                    id: doc.id,
                    type: 'Estudo' as const,
                    discipline: doc.data().disciplineName || 'Disciplina Ex.',
                    topic: 'Tópico Ex.', 
                    duration: `${Math.floor(doc.data().durationMinutes / 60)}h ${doc.data().durationMinutes % 60}m`,
                }));

                // 3. BUSCA O PROGRESSO DO PLANO 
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
                    nextPlanning: nextPlanning.slice(0, 3), 
                    nextRevisions: nextPlanning.slice(0, 2), 
                    progressPercent: currentProgress
                });
                setProgressPercent(currentProgress);

            } catch (error: any) {
                console.error("Erro CRÍTICO ao carregar dashboard:", error);
                toast({
                    title: "Erro de Servidor (Falha ao Renderizar)",
                    description: "Houve um erro de compilação ou conexão no servidor. Verifique o terminal Next.js.",
                    variant: "destructive",
                });
            } finally {
                setLoading(false);
            }
        };

        fetchData();
    }, [currentUser]);

    // --- RENDERIZAÇÃO ---
    
    // Componente de carregamento para os cards
    // CORREÇÃO: Usando 'any' para o Icone para resolver o erro 500 no SSR do Next.js
    const renderStatCard = (title: string, value: string | JSX.Element, Icon: any) => (
        <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                <CardTitle className="text-sm font-medium">{title}</CardTitle>
                <Icon className="h-4 w-4 text-muted-foreground" /> 
            </CardHeader>
            <CardContent>
                <div className="text-2xl font-bold">{value}</div>
            </CardContent>
        </Card>
    );

    if (loading || !data) {
        return <div className="grid grid-cols-4 gap-4"><Skeleton className="h-28 w-full" /><Skeleton className="h-28 w-full" /><Skeleton className="h-28 w-full" /><Skeleton className="h-28 w-full" /></div>;
    }
    
    const totalDuration = `${data.stats.totalTimeHours}h ${data.stats.totalTimeMinutes}m`;
    const globalAccuracy = `${data.stats.globalAccuracy.toFixed(1)}%`;

    return (
        <div className="w-full">
            <h1 className="text-3xl font-bold mb-6">Seu Painel de Estudos</h1>

            {/* Linha de KPIs Agregados */}
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-4 mb-8">
                {renderStatCard("Tempo Total de Estudo", totalDuration, Clock)}
                {renderStatCard("Desempenho Global", globalAccuracy, CheckCircle)}
                {renderStatCard("Questões Tentadas", data.stats.totalQuestionsAttempted.toString(), ListTodo)}
                {renderStatCard("Progresso no Edital", `${progressPercent}%`, BookOpenCheck)} 
            </div>

            {/* Progresso no Edital (Barra) */}
            <div className="mb-8">
                <h2 className="text-xl font-semibold mb-2">Progresso no Edital</h2>
                <div className="flex items-center space-x-2">
                    <div className="h-4 w-full bg-gray-700 rounded-full">
                        <div 
                            className="h-4 bg-green-500 rounded-full transition-all duration-500" 
                            style={{ width: `${progressPercent > 100 ? 100 : progressPercent}%` }}
                        />
                    </div>
                    <span className="font-bold">{progressPercent}%</span>
                </div>
            </div>

            {/* Seções de Revisões e Planejamento (Side-by-side) */}
            <div className="grid grid-cols-1 gap-8 lg:grid-cols-2">
                {/* Próximas Revisões */}
                <Card>
                    <CardHeader>
                        <CardTitle className="flex items-center space-x-2">
                            <CheckCircle className="h-5 w-5 text-yellow-500" />
                            <span>Próximas Revisões</span>
                        </CardTitle>
                    </CardHeader>
                    <CardContent>
                        {data.nextRevisions.length === 0 ? (
                            <p className="text-muted-foreground">Você não tem revisões agendadas para hoje.</p>
                        ) : (
                            <ul className="space-y-4">
                                {data.nextRevisions.map((item) => (
                                    <li key={item.id} className="border-l-4 border-yellow-500 pl-4">
                                        <p className="font-semibold">{item.discipline} - {item.topic}</p>
                                        <p className="text-sm text-muted-foreground">Revisão - {item.duration}</p>
                                    </li>
                                ))}
                            </ul>
                        )}
                    </CardContent>
                </Card>

                {/* Próximo Planejamento */}
                <Card>
                    <CardHeader>
                        <CardTitle className="flex items-center space-x-2">
                            <ListTodo className="h-5 w-5 text-blue-500" />
                            <span>Próximos Estudos</span>
                        </CardTitle>
                    </CardHeader>
                    <CardContent>
                         {data.nextPlanning.length === 0 ? (
                            <p className="text-muted-foreground">Não há estudos planejados para as próximas horas.</p>
                        ) : (
                            <ul className="space-y-4">
                                {data.nextPlanning.map((item) => (
                                    <li key={item.id} className="border-l-4 border-blue-500 pl-4">
                                        <p className="font-semibold">{item.discipline} - {item.topic}</p>
                                        <p className="text-sm text-muted-foreground">Estudo - {item.duration}</p>
                                    </li>
                                ))}
                            </ul>
                        )}
                    </CardContent>
                </Card>
            </div>
            
            {/* Espaço para o Painel de Disciplinas (Conforme a imagem) */}
            <div className="mt-8">
               <h2 className="text-2xl font-semibold mb-4">Análise Detalhada por Disciplina</h2>
               {/* Aqui seria o componente que carrega os dados de todas as disciplinas e tópicos */}
               <Skeleton className="h-64 w-full" />
            </div>

        </div>
    );
}