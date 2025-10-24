// src/app/(dashboard)/dashboard/page.tsx
"use client"; // Vamos usar o hook useAuth por enquanto

import { useAuth } from "@/contexts/auth-context";
import { Button } from "@/components/ui/button";

export default function DashboardHomePage() {
  const { currentUser } = useAuth();

  return (
    <div>
      <h1 className="text-3xl font-bold">
        Olá, {currentUser?.displayName || "Usuário"}!
      </h1>
      <p className="text-lg text-muted-foreground mt-2">
        Bem-vindo ao seu painel de estudos.
      </p>

      {/* Aqui é onde vamos começar a adicionar
        os componentes da sua "Home" (Gráficos, KPIs, etc.)
        que vimos nas primeiras imagens.
      */}
      <div className="mt-8 p-8 bg-white rounded-lg shadow">
        <p>Em breve: Seus gráficos de progresso e KPIs.</p>
      </div>
    </div>
  );
}