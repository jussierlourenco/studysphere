// src/components/dashboard/Sidebar.tsx
"use client"; // Obrigatório, pois usaremos hooks (usePathname, useAuth)

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useAuth } from "@/contexts/auth-context";
import { Logo } from "@/components/icons/logo";
import { Button } from "@/components/ui/button";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";

// Importando os ícones do Lucide
import {
  Home,
  LayoutGrid,
  FileText,
  CalendarDays,
  Repeat,
  History,
  BarChart,
  ClipboardCheck,
  LogOut,
  BookMarked, // Para Disciplinas
} from "lucide-react";

// 1. Definir nossa estrutura de links de navegação
const navLinks = [
  { name: "Home", href: "/dashboard", icon: Home },
  { name: "Planos", href: "/dashboard/planos", icon: LayoutGrid },
  { name: "Disciplinas", href: "/dashboard/disciplinas", icon: BookMarked },
  { name: "Edital", href: "/dashboard/edital", icon: FileText },
  { name: "Planejamento", href: "/dashboard/planejamento", icon: CalendarDays },
  { name: "Revisões", href: "/dashboard/revisoes", icon: Repeat },
  { name: "Histórico", href: "/dashboard/historico", icon: History },
  { name: "Estatísticas", href: "/dashboard/estatisticas", icon: BarChart },
  { name: "Simulados", href: "/dashboard/simulados", icon: ClipboardCheck },
];

export function Sidebar() {
  const pathname = usePathname();
  // Correção aplicada: Usando 'signOut' do seu contexto
  const { currentUser, signOut } = useAuth(); 
                                           
  // Pegando a primeira letra do nome para o Avatar
  const fallbackLetter = currentUser?.displayName?.[0].toUpperCase() || "U";

  return (
    <aside className="w-64 flex-shrink-0 bg-background shadow-lg flex flex-col h-screen">
      
      {/* 1. Seção do Logo (Topo) */}
      <div className="p-4 border-b h-16 flex items-center">
        <Link href="/dashboard" className="flex items-center gap-2">
          <Logo />
          <span className="text-xl font-headline font-bold text-primary">
            StudySphere
          </span>
        </Link>
      </div>

      {/* 2. Seção de Navegação (Meio, com scroll) */}
      <nav className="flex-1 p-4 space-y-2 overflow-y-auto">
        {navLinks.map((link) => {
          // Verifica se o link está ativo
          const isActive = pathname.startsWith(link.href);

          return (
            <Link
              key={link.name}
              href={link.href}
              className={`
                flex items-center gap-3 rounded-lg px-3 py-2 transition-all text-sm font-medium
                ${
                  isActive
                    ? "bg-primary text-primary-foreground" // Estilo Ativo
                    : "text-muted-foreground hover:bg-muted hover:text-foreground" // Estilo Padrão
                }
              `}
            >
              <link.icon className="h-4 w-4" />
              <span>{link.name}</span>
            </Link>
          );
        })}
      </nav>

      {/* 3. Seção do Usuário (Baixo) */}
      <div className="p-4 border-t">
        <div className="flex items-center gap-3 mb-4">
          <Avatar className="h-8 w-8">
            <AvatarFallback>{fallbackLetter}</AvatarFallback>
            {/* Se você tiver URL de foto: <AvatarImage src={currentUser?.photoURL} /> */}
          </Avatar>
          <span className="text-sm font-medium truncate text-foreground">
            {currentUser?.displayName}
          </span>
        </div>
        {/* Correção aplicada: Usando 'signOut' no onClick */}
        <Button onClick={signOut} variant="outline" className="w-full">
          <LogOut className="mr-2 h-4 w-4" />
          Sair
        </Button>
      </div>
    </aside>
  );
}
