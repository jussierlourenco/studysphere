// src/types/types.ts

import { Timestamp } from "firebase/firestore";

// ... (seus tipos existentes, como AuthFormData, ficam aqui)

// Define o que é um Plano de Estudos
export type StudyPlan = {
  id: string; // O ID do documento do Firestore
  name: string;
  targetDate: Timestamp; // Data da prova
  imageUrl?: string | null; // Imagem do card (opcional)
  userId: string; // ID do usuário dono do plano
  createdAt: Timestamp;
  
  // Estatísticas denormalizadas para leitura rápida
  // Vamos criar isso no Firestore
  summary_stats: {
    totalDisciplines: number;
    totalTopics: number;
    completedTopics: number;
  };
};
// src/types/types.ts

import { Timestamp } from "firebase/firestore";

// ... (seus tipos StudyPlan e AuthFormData ficam aqui) ...

// Define o que é uma Disciplina (dentro de um Plano)
export type PlanDiscipline = {
  id: string; // O ID do documento do Firestore
  name: string;
  planId: string; // ID do plano pai
  userId: string; // ID do usuário dono
  createdAt: Timestamp;
  importanceWeight: number; // O "Peso de Pareto" (ex: 1 a 5)
  
  // Estatísticas denormalizadas para o card
  summary_stats: {
    totalTopics: number;
    completedTopics: number;
  };
};

// (Opcional, mas bom já ter) Define o que é um Tópico
export type PlanTopic = {
  id: string; // O ID do documento
  name: string;
  isCompleted: boolean;
  order: number; // Para ordenar os tópicos
  disciplineId: string;
  planId: string;
  userId: string;
};
// src/types/types.ts
import { Timestamp } from "firebase/firestore";

// ... (seus tipos StudyPlan, AuthFormData, Discipline, e Topic) ...

// Adicione este novo tipo
export type ScheduledBlock = {
  id: string;
  userId: string;
  planId: string;
  disciplineId: string;
  disciplineName: string; // Denormalizado para leitura rápida
  date: Timestamp; // O dia em que deve ser feito
  durationMinutes: number; // Ex: 80 (para 1h20min)
  studyType: 'theory' | 'revision' | 'questions'; // O ícone (livro, repeat, gráfico)
};