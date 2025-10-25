// src/app/(dashboard)/layout.tsx
"use client";

import { useAuth } from "@/contexts/auth-context";
import { useRouter } from "next/navigation";
import { useEffect } from "react";
import { Loader2 } from "lucide-react";

// 1. Importe o novo componente Sidebar
// (Assumindo que você o criou em /src/components/dashboard/Sidebar.tsx)
import { Sidebar } from "@/components/dashboard/Sidebar"; 

export default function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const { currentUser, loading } = useAuth();
  const router = useRouter();

  useEffect(() => {
    if (!loading && !currentUser) {
      router.push("/"); 
    }
  }, [currentUser, loading, router]); 

  // 1. Se estiver carregando, mostre um spinner em tela cheia.
  if (loading) {
    return (
      <div className="flex h-screen w-full items-center justify-center bg-background">
        <Loader2 className="h-8 w-8 animate-spin text-primary" />
      </div>
    );
  }

  // 2. Se houver usuário, mostre o layout do dashboard.
  if (currentUser) {
    return (
      // 2. Mude o layout para usar flex
      <div className="flex h-screen bg-muted/40">
        
        {/* 3. Substitua o <aside> antigo pelo seu componente <Sidebar /> */}
        <Sidebar />
        
        {/* Conteúdo da Página */}
        <main className="flex-1 p-6 md:p-8 overflow-y-auto">
          {children}
        </main>

      </div>
    );
  }

  // 3. Se não estiver carregando e não houver usuário,
  // o useEffect já está redirecionando. Renderiza null.
  return null;
}
