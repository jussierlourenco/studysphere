// src/types/types.ts
import { Timestamp } from "firebase/firestore";

// --- 1. GERAL / UTILITÁRIOS ---

// (Se você tiver um tipo para dados de formulário AuthFormData, ele iria aqui)

// Define as horas de trabalho do usuário (usado no Planejamento)
export type DailyAvailability = {
  day: number; // 0 = Dom, 1 = Seg, ..., 6 = Sab
  dayName: string; 
  hours: number;
};


// --- 2. GESTÃO DE CONTEÚDO (Hierarquia) ---

// Define o que é um Plano de Estudos
export type StudyPlan = {
  id: string; // O ID do documento do Firestore
  name: string;
  targetDate: Timestamp; // Data da prova
  imageUrl?: string | null;
  userId: string;
  createdAt: Timestamp;
  
  summary_stats: {
    totalDisciplines: number;
    totalTopics: number;
    completedTopics: number;
  };
};

// Define o que é uma Disciplina (dentro de um Plano)
// Usamos 'Discipline' para consistência nos componentes.
export type Discipline = {
  id: string; 
  name: string;
  planId: string;
  userId: string;
  createdAt: Timestamp;
  importanceWeight: number; // O "Peso de Pareto" (1 a 5)
  
  summary_stats: {
    totalTopics: number;
    completedTopics: number;
  };
};

// Define o que é um Tópico (Edital Verticalizado)
// Usamos 'Topic' para consistência nos componentes.
export type Topic = {
  id: string; 
  name: string;
  isCompleted: boolean;
  
  // order?: number; // Removido 'order' pois não usamos ele na lógica principal ainda
  completedAt?: Timestamp | null; // Quando foi concluído
  
  disciplineId: string;
  planId: string;
  userId: string;
  createdAt: Timestamp;
};


// --- 3. PLANEJAMENTO E EXECUÇÃO ---

// Define um Bloco de Estudo agendado (usado no módulo Planejamento)
export type ScheduledBlock = {
  id: string;
  userId: string;
  planId: string;
  disciplineId: string;
  disciplineName: string; // Denormalizado
  date: Timestamp;
  durationMinutes: number;
  studyType: 'theory' | 'revision' | 'questions';
  importanceWeight: number; // NOVO: Peso para colorir (Pareto)
};

// Define uma tarefa de Revisão Agendada (SRS)
export type Review = {
  id: string;
  userId: string;
  planId: string;
  disciplineId: string;
  topicId: string;
  topicName: string; // Denormalizado para facilitar a exibição
  disciplineName: string; // Denormalizado
  
  dueDate: Timestamp; // A data em que a revisão deve ser feita
  originalStudyDate: Timestamp; // Data do estudo que gerou esta revisão
  intervalDays: number; // Intervalo de tempo (ex: 30, 60, 120 dias)
  
  status: 'programmed' | 'completed' | 'late' | 'ignored';
  completedAt?: Timestamp | null;
};

// Define uma Sessão de Estudo Registrada (log)
export type StudySession = {
  id: string;
  userId: string;
  planId: string;
  disciplineId: string;
  disciplineName: string; // Denormalizado
  
  date: Timestamp; // Data e hora do registro
  durationSeconds: number; // Tempo de estudo (em segundos)
  studyType: 'theory' | 'revision' | 'questions' | 'reading'; // O que foi feito
  
  // Métricas de desempenho
  questionsAttempted: number;
  questionsCorrect: number;
  
  // Outras métricas
  pagesRead: number;
  notes?: string;
  
  // Relacionamentos: Quais tópicos foram cobertos nesta sessão
  topicIds: string[]; 
};
