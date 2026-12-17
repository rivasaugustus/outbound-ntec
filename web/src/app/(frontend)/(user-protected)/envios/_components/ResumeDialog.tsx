'use client';

import { useState } from "react";
import { addDaysOrEmpty } from "@/lib/date-only";
import { resumeError } from "../_utils/envios";

import { Button } from "@/components/ui/button";
import { Dialog, Field, TextInput, Textarea } from "@/components/app/ui";

/** "Retomar depois": the contact leaves the queue and comes back in Retomadas on the date. Render with a `key`. */
export function ResumeDialog({ target, today, onOpenChange, onSave }: {
  target: { name: string } | null; today: string; onOpenChange: (o: boolean) => void; onSave: (date: string, reason: string) => Promise<void>;
}) {
  const [date, setDate] = useState(() => addDaysOrEmpty(today, 7));
  const [reason, setReason] = useState("");
  const [busy, setBusy] = useState(false);
  if (!target) return null;
  const error = resumeError(date, reason, today);
  const save = async () => { setBusy(true); try { await onSave(date, reason.trim()); onOpenChange(false); } catch { /* toast */ } finally { setBusy(false); } };
  return (
    <Dialog open onOpenChange={onOpenChange} title="Retomar depois" description={`${target.name} sai da fila e volta em Retomadas na data escolhida.`}
      footer={<><Button variant="secondary" onClick={() => onOpenChange(false)}>Cancelar</Button><Button disabled={busy || !!error} onClick={save}>Agendar retomada</Button></>}>
      <div className="flex flex-col gap-3">
        <Field label="Retomar em" htmlFor="lt-d" error={date && date < today ? error ?? undefined : undefined}>
          <TextInput id="lt-d" type="date" min={today} value={date} onChange={(e) => setDate(e.target.value)} />
        </Field>
        <Field label="Motivo (opcional)" htmlFor="lt-r" hint={`${reason.length} de 300 caracteres`}>
          <Textarea id="lt-r" rows={3} maxLength={300} value={reason} placeholder="Ex.: pediu para falar depois das férias" onChange={(e) => setReason(e.target.value)} />
        </Field>
      </div>
    </Dialog>
  );
}
