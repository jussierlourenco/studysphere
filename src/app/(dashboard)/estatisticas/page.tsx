// src/app/(dashboard)/estatisticas/page.tsx
"use client";

import { useEffect, useState } from "react";
import { useAuth } from "@/contexts/auth-context";
// Adicionado httpsCallableFromURL para resolver o problema de rede/proxy
import { functions } from "@/lib/firebase/config";
import { httpsCallable, httpsCallableFromURL } from "firebase/functions";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Loader2, Clock, CheckCircle, ListTodo, BookOpenCheck } from "lucide-react";
import { useToast } from "@/hooks/use-toast";

// Definição simples da estrutura de retorno da Cloud Function
type StatsData = {
    totalTimeHours: number;
    totalTimeMinutes: number;
    totalQuestionsAttempted: number;
    globalAccuracy: number;
    
    topErrorTopics: {
        id: string;
        name: string;
        disciplineName: string;
        errors: number;
        accuracy: number;
    }[];
};

const DUMMY_PLAN_ID = "vK3bHnBn0Ua0edMtJ10R"; 
// URL CORRETA DA FUNÇÃO (Força a chamada para o domínio implantado em southamerica-east1)
const STATS_FUNCTION_URL = "https://southamerica-east1-estudo-app-99ffc.cloudfunctions.net/getDashboardStats";


export default function EstatisticasPage() {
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
                // --- CORREÇÃO 1: Usar httpsCallableFromURL para resolver o erro CORS/Rede ---
                const getStats = httpsCallableFromURL(functions, STATS_FUNCTION_URL);
                
                // --- CORREÇÃO 2: Enviar o objeto de dados explicitamente ---
                // O erro "Invalid Request" é porque a função espera um objeto.
                const result = await getStats({
                     planId: DUMMY_PLAN_ID,
                     dateRangeStart: null, 
                     dateRangeEnd: null 
                }); 
                
                setStats(result.data as StatsData);
            } catch (error: any) {
                console.error("Erro ao carregar estatísticas:", error);
                // O erro de conexão na nuvem é comum, dê um feedback útil
                toast({
                    title: "Erro ao buscar Estatísticas",
                    description: "Falha na comunicação com o servidor. Verifique os logs da função Cloud.",
                    variant: "destructive",
                });
            } finally {
                setLoading(false);
            }
        };

        fetchStats();
    }, [currentUser]);

    // Componente de carregamento para os cards (MANTIDO)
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
    
    if (loading) {
        return <div className="grid grid-cols-4 gap-4"><Skeleton className="h-28 w-full" /><Skeleton className="h-28 w-full" /><Skeleton className="h-28 w-full" /><Skeleton className="h-28 w-full" /></div>;
    }

    if (!stats) {
        return <p className="text-muted-foreground">Não foi possível carregar as estatísticas. Tente novamente após registrar mais estudos.</p>;
    }
    
    const totalDuration = `${stats.totalTimeHours}h ${stats.totalTimeMinutes}m`;
    const globalAccuracy = `${stats.globalAccuracy.toFixed(1)}%`;
    const noQuestions = stats.totalQuestionsAttempted === 0;

    return (
        <div className="w-full">
            <h1 className="text-3xl font-bold mb-6">Estatísticas Detalhadas</h1>

            {/* KPIs PRINCIPAIS */}
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-4 mb-8">
                {renderStatCard("Tempo Total de Estudo", totalDuration, Clock)}
                {renderStatCard("Questões Tentadas", stats.totalQuestionsAttempted.toString(), ListTodo)}
                {renderStatCard("Acerto Global", globalAccuracy, CheckCircle)}
                {renderStatCard("Progressão Edital (Futuro)", "0%", BookOpenCheck)} 
            </div>

            {/* Tabela: Tópicos com Mais Erros */}
            <Card>
                <CardHeader>
                    <CardTitle>Top 10 Tópicos com Mais Erros</CardTitle>
                </CardHeader>
                <CardContent>
                    {noQuestions ? (
                        <p className="text-center text-muted-foreground">Registre sessões de estudo com questões para ver seu desempenho.</p>
                    ) : stats.topErrorTopics.length === 0 ? (
                        <p className="text-center text-muted-foreground">Parabéns! Nenhum tópico com erros significativos (ou dados incompletos).</p>
                    ) : (
                        <Table>
                            <TableHeader>
                                <TableRow>
                                    <TableHead>Tópico</TableHead>
                                    <TableHead className="text-center">Erros Brutos</TableHead>
                                    <TableHead className="text-right">Acerto</TableHead>
                                </TableRow>
                            </TableHeader>
                            <TableBody>
                                {stats.topErrorTopics.map((topic) => (
                                    <TableRow key={topic.id}>
                                        <TableCell>
                                            <p className="font-medium">{topic.name || topic.id}</p>
                                            <p className="text-xs text-muted-foreground">{topic.disciplineName}</p>
                                        </TableCell>
                                        <TableCell className="text-center text-lg font-bold text-red-500">
                                            {topic.errors.toFixed(0)}
                                        </TableCell>
                                        <TableCell className="text-right font-bold text-lg">
                                            {topic.accuracy.toFixed(1)}%
                                        </TableCell>
                                    </TableRow>
                                ))}
                            </TableBody>
                        </Table>
                    )}
                </CardContent>
            </Card>

            {/* Espaço para Gráficos Futuros */}
            <div className="mt-8">
               <h2 className="text-2xl font-semibold mb-4">Gráficos de Evolução (V2)</h2>
               <Skeleton className="h-64 w-full" />
            </div>
        </div>
    );
}