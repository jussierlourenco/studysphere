"use client";

import { useAuth } from "@/contexts/auth-context";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { LogOut } from "lucide-react";

export function WelcomePage() {
  const { currentUser, signOut } = useAuth();

  return (
    <Card className="w-full max-w-lg text-center shadow-lg">
        <CardHeader>
            <CardTitle className="text-3xl font-headline">
                Bem-vindo, {currentUser?.displayName || "Usuário"}!
            </CardTitle>
            <CardDescription>
                Seu painel de estudos está pronto.
            </CardDescription>
        </CardHeader>
        <CardContent className="flex flex-col items-center gap-6">
            <p className="text-muted-foreground">
                Estamos felizes em tê-lo aqui. Comece a planejar suas sessões de estudo e acompanhe seu progresso para alcançar o sucesso acadêmico.
            </p>
            <Button onClick={signOut} variant="outline">
                <LogOut className="mr-2 h-4 w-4" />
                Sair
            </Button>
        </CardContent>
    </Card>
  );
}
