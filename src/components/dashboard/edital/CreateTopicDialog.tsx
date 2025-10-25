// src/components/dashboard/edital/CreateTopicDialog.tsx
"use client";

import { useState } from "react";
import { useAuth } from "@/contexts/auth-context";
import { db } from "@/lib/firebase/config";
import { 
  collection, 
  doc, 
  runTransaction,
  serverTimestamp,
  increment // Importe para atualização atômica (mais seguro que ler e somar)
} from "firebase/firestore";
import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";
import * as z from "zod";
import { Loader2, PlusCircle } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
  DialogFooter,
} from "@/components/ui/dialog";
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { useToast } from "@/hooks/use-toast";

type CreateTopicDialogProps = {
  planId: string;
  disciplineId: string;
};

// Schema de validação
const topicSchema = z.object({
  name: z.string().min(5, { message: "O tópico deve ter uma descrição útil." }),
});

export function CreateTopicDialog({ planId, disciplineId }: CreateTopicDialogProps) {
  const { currentUser } = useAuth();
  const { toast } = useToast();
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(false);

  const form = useForm<z.infer<typeof topicSchema>>({
    resolver: zodResolver(topicSchema),
    defaultValues: { name: "" },
  });

  async function onSubmit(values: z.infer<typeof topicSchema>) {
    if (!currentUser) return;
    
    setLoading(true);
    try {
      // Usamos uma transação para garantir que a contagem no documento PAI esteja correta
      await runTransaction(db, async (transaction) => {
        
        // 1. Criar o novo Tópico
        const topicsCollectionRef = collection(
          db, 
          "users", currentUser.uid, 
          "plans", planId, 
          "disciplines", disciplineId, 
          "topics"
        );
        const newTopicRef = doc(topicsCollectionRef);
        
        transaction.set(newTopicRef, {
          name: values.name,
          planId: planId,
          disciplineId: disciplineId,
          userId: currentUser.uid,
          isCompleted: false, // Começa como incompleto
          createdAt: serverTimestamp(),
        });

        // 2. Atualizar o contador `totalTopics` na disciplina PAI
        const disciplineDocRef = doc(
          db, 
          "users", currentUser.uid, 
          "plans", planId, 
          "disciplines", disciplineId
        );
        
        // Usamos increment() para atualizar atomicamente
        transaction.update(disciplineDocRef, {
          "summary_stats.totalTopics": increment(1),
        });
      });
      
      toast({
        title: "Tópico Adicionado!",
        description: `O edital de ${disciplineId} foi atualizado.`,
      });
      
      form.reset();
      setOpen(false); // Fecha o modal
      
    } catch (error) {
      console.error("Erro na transação de tópico: ", error);
      toast({ title: "Erro", description: "Falha ao adicionar tópico.", variant: "destructive" });
    } finally {
      setLoading(false);
    }
  }

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button>
          <PlusCircle className="mr-2 h-4 w-4" />
          Adicionar Tópico
        </Button>
      </DialogTrigger>
      
      <DialogContent className="sm:max-w-[425px]">
        <DialogHeader>
          <DialogTitle>Adicionar Tópico ao Edital</DialogTitle>
          <p className="text-sm text-muted-foreground">Adicione um item do edital que precisa ser estudado.</p>
        </DialogHeader>
        <Form {...form}>
          <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-6 pt-4">
            <FormField
              control={form.control}
              name="name"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Descrição do Tópico</FormLabel>
                  <FormControl>
                    <Input placeholder="Ex: Lei 8.666/93 - Capítulo I" {...field} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
            
            <DialogFooter>
              <Button type="submit" disabled={loading}>
                {loading && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                Salvar Tópico
              </Button>
            </DialogFooter>
          </form>
        </Form>
      </DialogContent>
    </Dialog>
  );
}