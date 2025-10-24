// src/app/(dashboard)/layout.tsx
"use client";

import { useAuth } from "@/contexts/auth-context";
import { useRouter } from "next/navigation";
import { useEffect } from "react";
import { Loader2 } from "lucide-react"; // Ótimo para loading

// Vamos criar este componente em breve
// import { Sidebar } from "@/components/dashboard/sidebar"; 

export default function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const { currentUser, loading } = useAuth();
  const router = useRouter();

  useEffect(() => {
    // Se o auth-context terminou de carregar (loading=false)
    // E não há usuário (currentUser=null)
    // Então, redireciona para a página de login
    if (!loading && !currentUser) {
      router.push("/"); // Sua página com AuthForms
    }
  }, [currentUser, loading, router]); // Dependências do efeito

  // 1. Se estiver carregando, mostre um spinner em tela cheia.
  if (loading) {
    return (
      <div className="flex h-screen w-full items-center justify-center">
        <Loader2 className="h-8 w-8 animate-spin" />
      </div>
    );
  }

  // 2. Se houver usuário, mostre o layout do dashboard.
  if (currentUser) {
    return (
      <div className="flex h-screen bg-gray-100 dark:bg-gray-900">
        
        {/* <Sidebar />  -- Vamos adicionar o componente real aqui no próximo passo */}
        <aside className="w-64 flex-shrink-0 bg-white dark:bg-gray-800 shadow-md">
           <div className="h-full p-4">
              <h2 className="text-2xl font-bold font-headline text-center">
                StudySphere
              </h2>
              <nav className="mt-8">
                {/* Links provisórios */}
                <a href="/dashboard" className="block py-2 px-4 rounded hover:bg-gray-200 dark:hover:bg-gray-700">Home</a>
                <a href="/planos" className="block py-2 px-4 rounded hover:bg-gray-200 dark:hover:bg-gray-700">Planos</a>
              </nav>
           </div>
        </aside>
        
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