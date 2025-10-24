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