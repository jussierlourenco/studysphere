// src/components/dashboard/planos/CreateDisciplineDialog.tsx
"use client";

import { useState } from "react";
import { useAuth } from "@/contexts/auth-context";
import { db } from "@/lib/firebase/config";
import {
  collection,
  addDoc,
  serverTimestamp,
  doc,
  runTransaction, // Importe o runTransaction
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
  DialogDescription,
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
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"; // Usaremos um Select para o "Peso"
import { useToast } from "@/hooks/use-toast";

// Props que o componente espera
type CreateDisciplineDialogProps = {
  planId: string;
};

// Schema de validação
const disciplineSchema = z.object({
  name: z.string().min(3, { message: "O nome deve ter pelo menos 3 caracteres." }),
  importanceWeight: z.string().min(1, { message: "Selecione um peso." }),
});

export function CreateDisciplineDialog({ planId }: CreateDisciplineDialogProps) {
  const { currentUser } = useAuth();
  const { toast } = useToast();
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(false);

  const form = useForm<z.infer<typeof disciplineSchema>>({
    resolver: zodResolver(disciplineSchema),
    defaultValues: { name: "" },
  });

  async function onSubmit(values: z.infer<typeof disciplineSchema>) {
    if (!currentUser) return;

    setLoading(true);
    try {
      // ---- INÍCIO DA TRANSAÇÃO ----
      // Usamos uma transação para garantir que ambas as operações (criar
      // disciplina e atualizar o plano) ocorram juntas ou nenhuma ocorra.
      await runTransaction(db, async (transaction) => {
        // 1. **LEITURA PRIMEIRO**: Pegue o documento do plano para obter o contador atual.
        const planDocRef = doc(db, "users", currentUser.uid, "plans", planId);
        const planDoc = await transaction.get(planDocRef);

        if (!planDoc.exists()) {
          throw "Plano não encontrado!";
        }

        // 2. **ESCRITA DEPOIS**: Crie a nova disciplina.
        const newDisciplineRef = doc(
          collection(db, "users", currentUser.uid, "plans", planId, "disciplines")
        );

        transaction.set(newDisciplineRef, {
          name: values.name,
          importanceWeight: parseInt(values.importanceWeight, 10),
          planId: planId,
          userId: currentUser.uid,
          createdAt: serverTimestamp(),
          summary_stats: {
            totalTopics: 0,
            completedTopics: 0,
          },
        });

        // 3. **ESCRITA DEPOIS**: Calcule o novo total e atualize o plano.
        const currentStats = planDoc.data().summary_stats;
        const newTotalDisciplines = (currentStats.totalDisciplines || 0) + 1;

        transaction.update(planDocRef, {
          "summary_stats.totalDisciplines": newTotalDisciplines,
        });
      });
      // ---- FIM DA TRANSAÇÃO ----

      toast({
        title: "Sucesso!",
        description: `Disciplina "${values.name}" adicionada.`,
      });

      form.reset();
      setOpen(false); // Fecha o modal

    } catch (error) {
      console.error("Erro na transação: ", error);
      toast({
        title: "Erro ao adicionar disciplina",
        description: "Tente novamente.",
        variant: "destructive",
      });
    } finally {
      setLoading(false);
    }
  }

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        {/* Este é o botão que o usuário vê na página */}
        <Button>
          <PlusCircle className="mr-2 h-4 w-4" />
          Nova Disciplina
        </Button>
      </DialogTrigger>

      {/* Conteúdo do Modal */}
      <DialogContent className="sm:max-w-[425px]">
        <DialogHeader>
          <DialogTitle>Adicionar Nova Disciplina</DialogTitle>
          <DialogDescription>
            Defina o nome e o peso (importância) da disciplina.
          </DialogDescription>
        </DialogHeader>
        <Form {...form}>
          <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-6">
            <FormField
              control={form.control}
              name="name"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Nome da Disciplina</FormLabel>
                  <FormControl>
                    <Input placeholder="Ex: Direito Tributário" {...field} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

            <FormField
              control={form.control}
              name="importanceWeight"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Peso (Importância)</FormLabel>
                  <Select
                    onValueChange={field.onChange}
                    defaultValue={field.value}
                  >
                    <FormControl>
                      <SelectTrigger>
                        <SelectValue placeholder="Selecione o peso (1-5)" />
                      </SelectTrigger>
                    </FormControl>
                    <SelectContent>
                      <SelectItem value="5">5 (Muito Alto)</SelectItem>
                      <SelectItem value="4">4 (Alto)</SelectItem>
                      <SelectItem value="3">3 (Médio)</SelectItem>
                      <SelectItem value="2">2 (Baixo)</SelectItem>
                      <SelectItem value="1">1 (Muito Baixo)</SelectItem>
                    </SelectContent>
                  </Select>
                  <FormMessage />
                </FormItem>
              )}
            />

            <DialogFooter>
              <Button
                type="button"
                variant="ghost"
                onClick={() => setOpen(false)}
              >
                Cancelar
              </Button>
              <Button type="submit" disabled={loading}>
                {loading && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                Salvar Disciplina
              </Button>
            </DialogFooter>
          </form>
        </Form>
      </DialogContent>
    </Dialog>
  );
}
