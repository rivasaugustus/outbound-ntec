'use client';

import { useState } from "react";
import { addDaysOrEmpty } from "@/lib/date-only";
import { rescheduleError } from "../_utils/resumptions";

import { Button } from "@/components/ui/button";
import { Dialog, Field, TextInput } from "@/components/app/ui";

/** "Trocar a data da retomada". Render with a `key` so it starts fresh. */
export function RescheduleDialog({ target, today, onOpenChange, onSave }: {
  target: { name: string } | null; today: string; onOpenChange: (o: boolean) => void; onSave: (date: string) => Promise<void>;
}) {
  const [date, setDate] = useState(() => addDaysOrEmpty(today, 7));
  const [busy, setBusy] = useState(false);
  if (!target) return null;
  const error = rescheduleError(date, today);
  const save = async () => { setBusy(true); try { await onSave(date); onOpenChange(false); } catch { /* toast */ } finally { setBusy(false); } };
  return (
    <Dialog open onOpenChange={onOpenChange} title="Trocar a data da retomada" description={target.name}
      footer={<><Button variant="secondary" onClick={() => onOpenChange(false)}>Cancelar</Button><Button disabled={busy || !!error} onClick={save}>Salvar data</Button></>}>
      <Field label="Nova data" htmlFor="rd-d" error={date && error ? error : undefined}>
        <TextInput id="rd-d" type="date" min={today} value={date} onChange={(e) => setDate(e.target.value)} />
      </Field>
    </Dialog>
  );
}
