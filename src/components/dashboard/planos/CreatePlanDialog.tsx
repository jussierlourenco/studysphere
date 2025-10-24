// src/components/dashboard/planos/CreatePlanDialog.tsx
"use client";

import { useState } from "react";
import { useAuth } from "@/contexts/auth-context";
import { db } from "@/lib/firebase/config";
import { collection, addDoc, serverTimestamp } from "firebase/firestore";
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
import { Calendar } from "@/components/ui/calendar"; // Vamos precisar do Calendário
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { CalendarIcon } from "lucide-react";
import { format } from "date-fns";
import { ptBR } from "date-fns/locale";
import { useToast } from "@/hooks/use-toast";

// Schema de validação do formulário
const planSchema = z.object({
  name: z.string().min(3, { message: "O nome deve ter pelo menos 3 caracteres." }),
  targetDate: z.date({ required_error: "A data da prova é obrigatória." }),
});

export function CreatePlanDialog() {
  const { currentUser }_ = useAuth();
  const { toast }_ = useToast();
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(false);

  const form = useForm<z.infer<typeof planSchema>>({
    resolver: zodResolver(planSchema),
    defaultValues: { name: "" },
  });

  async function onSubmit(values: z.infer<typeof planSchema>) {
    if (!currentUser) {
      return toast({ title: "Erro", description: "Você precisa estar logado.", variant: "destructive" });
    }
    
    setLoading(true);
    try {
      // Cria o novo plano na subcoleção do usuário
      const plansCollectionRef = collection(db, "users", currentUser.uid, "plans");
      
      await addDoc(plansCollectionRef, {
        name: values.name,
        targetDate: values.targetDate, // Firestore converte Date para Timestamp
        userId: currentUser.uid,
        createdAt: serverTimestamp(),
        imageUrl: null,
        // Inicia as estatísticas zeradas
        summary_stats: {
          totalDisciplines: 0,
          totalTopics: 0,
          completedTopics: 0,
        },
      });

      toast({
        title: "Sucesso!",
        description: `Plano "${values.name}" criado.`,
      });
      
      form.reset();
      setOpen(false); // Fecha o modal
      
    } catch (error) {
      console.error("Erro ao criar plano: ", error);
      toast({
        title: "Erro ao criar plano",
        description: "Tente novamente.",
        variant: "destructive",
      });
    } finally {
      setLoading(false);
    }
  }

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      {/* Este é o Card que o usuário vê na página */}
      <DialogTrigger asChild>
        <button
          className="
            flex flex-col items-center justify-center 
            w-full h-48 p-6 rounded-lg 
            border-2 border-dashed border-muted-foreground/30
            hover:border-primary hover:bg-muted/50
            transition-all duration-300 ease-in-out
            text-muted-foreground hover:text-primary
          "
        >
          <PlusCircle className="h-12 w-12" />
          <span className="mt-2 text-lg font-semibold">Criar Novo Plano</span>
          <span className="text-sm">Adicione disciplinas de um edital</span>
        </button>
      </DialogTrigger>
      
      {/* Este é o Conteúdo do Modal */}
      <DialogContent className="sm:max-w-[425px]">
        <DialogHeader>
          <DialogTitle>Criar Novo Plano de Estudos</DialogTitle>
          <DialogDescription>
            Dê um nome e defina a data da sua prova.
          </DialogDescription>
        </DialogHeader>
        <Form {...form}>
          <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-6">
            <FormField
              control={form.control}
              name="name"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Nome do Plano</FormLabel>
                  <FormControl>
                    <Input placeholder="Ex: Plano SEFAZ-RN" {...field} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
            
            <FormField
              control={form.control}
              name="targetDate"
              render={({ field }) => (
                <FormItem className="flex flex-col">
                  <FormLabel>Data da Prova</FormLabel>
                  <Popover>
                    <PopoverTrigger asChild>
                      <FormControl>
                        <Button
                          variant={"outline"}
                          className={`
                            w-full pl-3 text-left font-normal
                            ${!field.value && "text-muted-foreground"}
                          `}
                        >
                          {field.value ? (
                            format(field.value, "PPP", { locale: ptBR })
                          ) : (
                            <span>Escolha uma data</span>
                          )}
                          <CalendarIcon className="ml-auto h-4 w-4 opacity-50" />
                        </Button>
                      </FormControl>
                    </PopoverTrigger>
                    <PopoverContent className="w-auto p-0" align="start">
                      <Calendar
                        mode="single"
                        selected={field.value}
                        onSelect={field.onChange}
                        disabled={(date) => date < new Date() || date < new Date("1900-01-01")}
                        initialFocus
                      />
                    </PopoverContent>
                  </Popover>
                  <FormMessage />
                </FormItem>
              )}
            />
            
            <DialogFooter>
              <Button type="button" variant="ghost" onClick={() => setOpen(false)}>Cancelar</Button>
              <Button type="submit" disabled={loading}>
                {loading && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                Salvar Plano
              </Button>
            </DialogFooter>
          </form>
        </Form>
      </DialogContent>
    </Dialog>
  );
}