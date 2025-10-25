// src/components/dashboard/planejamento/AvailabilityConfigDialog.tsx
"use client";

import { useState } from "react";
import { Settings, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
  DialogFooter,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useToast } from "@/hooks/use-toast";

// O TIPO DailyAvailability (necessário para o Page.tsx)
export type DailyAvailability = {
  day: number; // 0 = Dom, 1 = Seg, ..., 6 = Sab
  dayName: string; 
  hours: number;
};

type AvailabilityConfigDialogProps = {
  initialAvailability: DailyAvailability[]; 
  onSave: (newAvailability: DailyAvailability[]) => void;
};

export function AvailabilityConfigDialog({ 
  initialAvailability, 
  onSave 
}: AvailabilityConfigDialogProps) {
  
  const { toast } = useToast();
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  // Usa o estado inicial recebido como base
  const [formData, setFormData] = useState(initialAvailability);

  // Garante que o formulário atualize quando a prop inicial mudar (ex: ao carregar do LocalStorage)
  useState(() => {
    setFormData(initialAvailability);
  }, [initialAvailability]);


  const handleHourChange = (dayIndex: number, newHours: string) => {
    // Garante que o valor seja um número inteiro positivo
    const hours = parseInt(newHours) || 0;
    setFormData(prev => 
      prev.map(day => 
        day.day === dayIndex ? { ...day, hours: Math.max(0, Math.min(12, hours)) } : day // Limite em 12h
      )
    );
  };

  const handleSave = () => {
    setLoading(true);
    // Chama a função onSave do pai (page.tsx) para atualizar o estado e o LocalStorage
    onSave(formData);
    
    toast({
        title: "Horas Salvas",
        description: "Disponibilidade atualizada para o próximo replanejamento.",
    });
    
    setLoading(false);
    setOpen(false); // Fecha o modal
  };

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button variant="outline" size="sm" className="ml-4">
          <Settings className="mr-2 h-4 w-4" />
          Configurar Horas
        </Button>
      </DialogTrigger>
      
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Horas Diárias Disponíveis</DialogTitle>
        </DialogHeader>
        
        <div className="space-y-4 pt-4">
          {formData.map((day) => (
            <div key={day.day} className="flex items-center justify-between">
              <Label className="w-1/3">{day.dayName}</Label>
              <Input
                type="number"
                min="0"
                max="12"
                // Garante que o campo esteja vazio se o valor for 0, para melhor UX
                value={day.hours === 0 ? "" : day.hours.toString()} 
                onChange={(e) => handleHourChange(day.day, e.target.value)}
                className="w-20 text-center"
              />
              <span className="w-1/3 text-right text-sm text-muted-foreground">horas</span>
            </div>
          ))}
        </div>
        
        <DialogFooter>
          <Button onClick={handleSave} disabled={loading}>
            {loading && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
            Salvar Configuração
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}