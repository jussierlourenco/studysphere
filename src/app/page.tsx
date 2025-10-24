// src/app/page.tsx
"use client";

import { useAuth } from "@/contexts/auth-context";
import { AuthForms } from "@/components/auth/auth-forms";
// Não precisamos mais da WelcomePage, pois agora temos /dashboard
// import { WelcomePage } from "@/components/dashboard/welcome-page";
import { Skeleton } from "@/components/ui/skeleton";

// 1. Importe o useRouter para o redirecionamento
import { useRouter } from "next/navigation";
import { useEffect } from "react";

export default function Home() {
  const { currentUser, loading } = useAuth();
  const router = useRouter(); // 2. Inicialize o router

  // 3. Adicione este useEffect
  useEffect(() => {
    if (!loading && currentUser) {
      // Se não estiver carregando e o usuário EXISTIR,
      // redirecione para o dashboard
      router.push("/dashboard");
    }
  }, [currentUser, loading, router]);

  // Se estiver carregando, mostre o Skeleton
  if (loading) {
    return (
      <main className="flex min-h-screen flex-col items-center justify-center p-4">
        <div className="flex flex-col items-center gap-4 w-full max-w-sm">
          <Skeleton className="h-12 w-12 rounded-full" />
          <Skeleton className="h-8 w-48" />
          <Skeleton className="h-4 w-full" />
          <Skeleton className="h-10 w-full mt-4" />
        </div>
      </main>
    );
  }

  // Se não estiver carregando e NÃO houver usuário, mostre o AuthForms
  if (!currentUser) {
    return (
      <main className="flex min-h-screen flex-col items-center justify-center p-4">
        <AuthForms />
      </main>
    );
  }

  // Se não estiver carregando e HOUVER usuário,
  // o useEffect está redirecionando. Renderize null para evitar piscar.
  return null;
}