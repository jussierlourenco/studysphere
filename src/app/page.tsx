"use client";

import { useAuth } from "@/contexts/auth-context";
import { AuthForms } from "@/components/auth/auth-forms";
import { WelcomePage } from "@/components/dashboard/welcome-page";
import { Skeleton } from "@/components/ui/skeleton";

export default function Home() {
  const { currentUser, loading } = useAuth();

  return (
    <main className="flex min-h-screen flex-col items-center justify-center p-4">
      {loading ? (
        <div className="flex flex-col items-center gap-4 w-full max-w-sm">
          <Skeleton className="h-12 w-12 rounded-full" />
          <Skeleton className="h-8 w-48" />
          <Skeleton className="h-4 w-full" />
          <Skeleton className="h-10 w-full mt-4" />
        </div>
      ) : currentUser ? (
        <WelcomePage />
      ) : (
        <AuthForms />
      )}
    </main>
  );
}
