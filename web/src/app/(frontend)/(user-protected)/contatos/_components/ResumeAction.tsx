'use client';

import { useState } from "react";
import toast from "react-hot-toast";

import { createResumption } from "@/frontend/(user-protected)/envios/actions/envios";
import { ddmm } from "@/lib/date-only";
import type { ContactDetail } from "../actions/contacts";

import { CalendarClock } from "lucide-react";
import { Button } from "@/components/ui/button";
import { ResumeDialog } from "@/frontend/(user-protected)/envios/_components/ResumeDialog";

/**
 * "Retomar depois" from the contact drawer, also for contacts out of the cadence (closed or
 * discarded): on the date the contact shows in Retomadas, where the hunter restarts the cadence.
 */
export function ResumeAction({ detail, onChanged }: { detail: ContactDetail; onChanged: () => void }) {
  const [open, setOpen] = useState(false);
  if (!detail.canResume) return null;
  const pending = detail.pendingResumption;

  const save = async (resumeOn: string, reason: string) => {
    try {
      await createResumption(detail.id, resumeOn, reason || null);
      onChanged();
      toast.success(`Retomada agendada para ${ddmm(resumeOn)}.`);
    } catch (e) { toast.error(e instanceof Error ? e.message : "Não foi possível salvar."); throw e; }
  };

  return (
    <>
      <div className="flex items-center justify-between gap-3">
        <p className="text-[13px] text-muted-foreground">
          {pending ? `Retomada marcada para ${ddmm(pending.resumeOn)}.` : "Quer voltar a falar com este contato depois?"}
        </p>
        <Button variant="secondary" size="sm" onClick={() => setOpen(true)}>
          <CalendarClock className="size-4" aria-hidden />{pending ? "Mudar retomada" : "Retomar depois"}
        </Button>
      </div>
      {open && <ResumeDialog target={{ name: detail.contact.name }} today={detail.today} onOpenChange={setOpen} onSave={save} />}
    </>
  );
}
