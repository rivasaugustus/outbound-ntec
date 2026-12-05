'use client';

import { CalendarClock, Pencil, PhoneOff, UserX } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/app/ui";

/** "Mais ações" of a queue card (the prototype uses a dialog). */
export function MoreDialog({ target, hasWhatsappSteps, onOpenChange, onEdit, onResume, onNoWhatsapp, onDiscard }: {
  target: { name: string; noWhatsapp: boolean } | null; hasWhatsappSteps: boolean; onOpenChange: (o: boolean) => void;
  onEdit: () => void; onResume: () => void; onNoWhatsapp: () => void; onDiscard: () => void;
}) {
  if (!target) return null;
  const act = (fn: () => void) => () => { onOpenChange(false); fn(); };
  const row = "justify-start";
  return (
    <Dialog open onOpenChange={onOpenChange} title={target.name} description="Mais ações para este contato">
      <div className="flex flex-col gap-2">
        <Button variant="secondary" className={row} onClick={act(onEdit)}><Pencil />Editar dados</Button>
        <Button variant="secondary" className={row} onClick={act(onResume)}><CalendarClock />Retomar depois</Button>
        {hasWhatsappSteps && !target.noWhatsapp && <Button variant="secondary" className={row} onClick={act(onNoWhatsapp)}><PhoneOff />Sem WhatsApp (pula os toques de WhatsApp)</Button>}
        <Button variant="danger-ghost" className={row} onClick={act(onDiscard)}><UserX />Descartar contato</Button>
      </div>
    </Dialog>
  );
}
