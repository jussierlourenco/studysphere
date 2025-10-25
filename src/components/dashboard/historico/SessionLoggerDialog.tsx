// src/components/dashboard/historico/SessionLoggerDialog.tsx
"use client";

import { useState, useEffect } from "react";
import { useAuth } from "@/contexts/auth-context";
import { db, functions } from "@/lib/firebase/config";
import {
  collection,
  query,
  onSnapshot,
  addDoc,
  serverTimestamp,
} from "firebase/firestore";
import { httpsCallable } from "firebase/functions";
import { Discipline, Topic, StudySession } from "@/types/types";
import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";
import * as z from "zod";
import { Loader2, PlusCircle, BookPlus } from "lucide-react";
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
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { useToast } from "@/hooks/use-toast";
import { Popover, PopoverTrigger, PopoverContent } from "@/components/ui/popover";
import { Command, CommandInput, CommandEmpty, CommandGroup, CommandItem } from "@/components/ui/command";
import { Check, ChevronsUpDown } from "lucide-react";
import { cn } from "@/lib/utils";

// Schema de validação
const sessionSchema = z.object({
  disciplineId: z.string().min(1, "Selecione uma disciplina."),
  studyType: z.enum(["theory", "revision", "questions", "reading"]),
  durationHours: z.coerce.number().min(0).max(12),
  durationMinutes: z.coerce.number().min(0).max(59),
  questionsAttempted: z.coerce.number().min(0).optional(),
  questionsCorrect: z.coerce.number().min(0).optional(),
  topicIds: z.array(z.string()).optional(),
}).refine(data => data.durationHours > 0 || data.durationMinutes > 0, {
  message: "A duração da sessão não pode ser zero.",
  path: ["durationMinutes"],
});

export function SessionLoggerDialog() {
  const { currentUser } = useAuth();
  const { toast } = useToast();
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [disciplines, setDisciplines] = useState<Discipline[]>([]);
  const [topics, setTopics] = useState<Topic[]>([]);
  
  const form = useForm<z.infer<typeof sessionSchema>>({
    resolver: zodResolver(sessionSchema),
    defaultValues: {
      durationHours: 0,
      durationMinutes: 30,
      questionsAttempted: 0,
      questionsCorrect: 0,
      topicIds: [],
    },
  });

  const selectedDisciplineId = form.watch("disciplineId");
  const selectedStudyType = form.watch("studyType");

  // Busca disciplinas do usuário
  useEffect(() => {
    if (!currentUser || !open) return;

    const disciplinesQuery = query(collection(db, `users/${currentUser.uid}/disciplines`));
    
    // Fallback: Busca em todos os planos se a coleção de topo não funcionar
    const allDisciplines: Discipline[] = [];
    const plansRef = collection(db, `users/${currentUser.uid}/plans`);
    const unsubscribePlans = onSnapshot(plansRef, async (plansSnapshot) => {
        plansSnapshot.forEach(planDoc => {
            const disciplinesInPlanRef = collection(planDoc.ref, "disciplines");
            onSnapshot(disciplinesInPlanRef, (disciplinesSnapshot) => {
                disciplinesSnapshot.forEach(discDoc => {
                    if (!allDisciplines.some(d => d.id === discDoc.id)) {
                         allDisciplines.push({ id: discDoc.id, ...discDoc.data() } as Discipline);
                    }
                });
                setDisciplines([...allDisciplines]);
            });
        });
    });

    return () => unsubscribePlans();
  }, [currentUser, open]);
  
  // Busca tópicos da disciplina selecionada
  useEffect(() => {
    if (!selectedDisciplineId || !currentUser) {
        setTopics([]);
        return;
    }
    const selectedDiscipline = disciplines.find(d => d.id === selectedDisciplineId);
    if (!selectedDiscipline) return;
    
    const topicsRef = collection(db, `users/${currentUser.uid}/plans/${selectedDiscipline.planId}/disciplines/${selectedDisciplineId}/topics`);
    const unsubscribe = onSnapshot(topicsRef, (snapshot) => {
        setTopics(snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as Topic)));
    });
    
    return () => unsubscribe();

  }, [selectedDisciplineId, currentUser, disciplines]);


  async function onSubmit(values: z.infer<typeof sessionSchema>) {
    if (!currentUser) return;
    
    const { disciplineId, topicIds, studyType } = values;
    const selectedDiscipline = disciplines.find(d => d.id === disciplineId);
    if (!selectedDiscipline) return;

    setLoading(true);
    try {
      // 1. Cria a sessão de estudo
      const sessionsRef = collection(db, `users/${currentUser.uid}/study_sessions`);
      await addDoc(sessionsRef, {
        userId: currentUser.uid,
        planId: selectedDiscipline.planId,
        disciplineId: disciplineId,
        disciplineName: selectedDiscipline.name,
        date: serverTimestamp(),
        durationSeconds: (values.durationHours * 3600) + (values.durationMinutes * 60),
        studyType,
        questionsAttempted: values.questionsAttempted || 0,
        questionsCorrect: values.questionsCorrect || 0,
        pagesRead: 0, // Placeholder
        notes: "", // Placeholder
        topicIds: topicIds || [],
      });

      // 2. Se for estudo novo (theory/reading), chama a CF para agendar revisões
      if ((studyType === 'theory' || studyType === 'reading') && topicIds && topicIds.length > 0) {
        const scheduleReviews = httpsCallable(functions, 'scheduleReviews');
        await scheduleReviews({
            planId: selectedDiscipline.planId,
            disciplineId: disciplineId,
            disciplineName: selectedDiscipline.name,
            studyType,
            topicIds,
            date: new Date().toISOString(),
        });
         toast({ title: "Sessão e Revisões Agendadas!", description: "Seu registro e as futuras revisões foram salvos." });
      } else {
         toast({ title: "Sessão Registrada!", description: "Seu histórico foi atualizado." });
      }
      
      form.reset();
      setOpen(false);
      
    } catch (error: any) {
      console.error("Erro ao registrar sessão: ", error);
      toast({ title: "Erro", description: error.message || "Falha ao registrar sessão.", variant: "destructive" });
    } finally {
      setLoading(false);
    }
  }

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button>
          <BookPlus className="mr-2 h-4 w-4" />
          Registrar Sessão
        </Button>
      </DialogTrigger>
      
      <DialogContent className="sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle>Registrar Sessão de Estudo</DialogTitle>
        </DialogHeader>
        <Form {...form}>
          <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4 pt-4">
            
            <FormField
              control={form.control}
              name="disciplineId"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Disciplina</FormLabel>
                   <Select onValueChange={field.onChange} defaultValue={field.value}>
                    <FormControl>
                      <SelectTrigger>
                        <SelectValue placeholder="Selecione a disciplina estudada..." />
                      </SelectTrigger>
                    </FormControl>
                    <SelectContent>
                      {disciplines.map(d => <SelectItem key={d.id} value={d.id}>{d.name}</SelectItem>)}
                    </SelectContent>
                  </Select>
                  <FormMessage />
                </FormItem>
              )}
            />
            
            { (selectedStudyType === 'theory' || selectedStudyType === 'reading') && (
                <FormField
                  control={form.control}
                  name="topicIds"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Tópicos Estudados (Opcional)</FormLabel>
                      <Popover>
                        <PopoverTrigger asChild>
                          <FormControl>
                            <Button
                              variant="outline"
                              role="combobox"
                              className={cn(
                                "w-full justify-between",
                                !field.value?.length && "text-muted-foreground"
                              )}
                            >
                             {field.value && field.value.length > 0
                                ? `${field.value.length} tópicos selecionados`
                                : "Selecione os tópicos..."}
                              <ChevronsUpDown className="ml-2 h-4 w-4 shrink-0 opacity-50" />
                            </Button>
                          </FormControl>
                        </PopoverTrigger>
                        <PopoverContent className="w-[--radix-popover-trigger-width] p-0">
                          <Command>
                            <CommandInput placeholder="Buscar tópico..." />
                            <CommandEmpty>Nenhum tópico encontrado.</CommandEmpty>
                            <CommandGroup className="max-h-64 overflow-y-auto">
                              {topics.map((topic) => (
                                <CommandItem
                                  value={topic.name}
                                  key={topic.id}
                                  onSelect={() => {
                                    const currentValues = field.value || [];
                                    const newValue = currentValues.includes(topic.id)
                                      ? currentValues.filter(id => id !== topic.id)
                                      : [...currentValues, topic.id];
                                    field.onChange(newValue);
                                  }}
                                >
                                  <Check
                                    className={cn(
                                      "mr-2 h-4 w-4",
                                      field.value?.includes(topic.id)
                                        ? "opacity-100"
                                        : "opacity-0"
                                    )}
                                  />
                                  {topic.name}
                                </CommandItem>
                              ))}
                            </CommandGroup>
                          </Command>
                        </PopoverContent>
                      </Popover>
                      <FormMessage />
                    </FormItem>
                  )}
                />
            )}
            
            <div className="grid grid-cols-2 gap-4">
                <FormField
                  control={form.control}
                  name="studyType"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Tipo de Estudo</FormLabel>
                      <Select onValueChange={field.onChange} defaultValue={String(field.value)}>
                        <FormControl>
                          <SelectTrigger>
                            <SelectValue placeholder="Selecione o tipo..." />
                          </SelectTrigger>
                        </FormControl>
                        <SelectContent>
                          <SelectItem value="theory">Teoria</SelectItem>
                          <SelectItem value="reading">Leitura</SelectItem>
                          <SelectItem value="revision">Revisão</SelectItem>
                          <SelectItem value="questions">Questões</SelectItem>
                        </SelectContent>
                      </Select>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <div className="flex gap-2">
                     <FormField
                      control={form.control}
                      name="durationHours"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>Horas</FormLabel>
                          <FormControl>
                            <Input type="number" min="0" max="12" {...field} />
                          </FormControl>
                        </FormItem>
                      )}
                    />
                    <FormField
                      control={form.control}
                      name="durationMinutes"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>Minutos</FormLabel>
                          <FormControl>
                            <Input type="number" min="0" max="59" {...field} />
                          </FormControl>
                        </FormItem>
                      )}
                    />
                </div>
            </div>

            {selectedStudyType === 'questions' && (
                <div className="grid grid-cols-2 gap-4">
                     <FormField
                      control={form.control}
                      name="questionsAttempted"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>Questões Feitas</FormLabel>
                          <FormControl>
                            <Input type="number" min="0" {...field} />
                          </FormControl>
                        </FormItem>
                      )}
                    />
                    <FormField
                      control={form.control}
                      name="questionsCorrect"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>Acertos</FormLabel>
                          <FormControl>
                            <Input type="number" min="0" {...field} />
                          </FormControl>
                        </FormItem>
                      )}
                    />
                </div>
            )}
            
            <DialogFooter>
              <Button type="submit" disabled={loading}>
                {loading && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                Registrar
              </Button>
            </DialogFooter>
          </form>
        </Form>
      </DialogContent>
    </Dialog>
  );
}
