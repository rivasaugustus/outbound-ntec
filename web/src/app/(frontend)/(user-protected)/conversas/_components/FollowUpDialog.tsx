'use client';

import { useState } from "react";
import { addDaysOrEmpty } from "@/lib/date-only";
import { followUpError } from "../_utils/conversations";

import { Button } from "@/components/ui/button";
import { Dialog, Field, TextInput } from "@/components/app/ui";

export type FollowUpTarget = { name: string; task?: { title: string; dueOn: string } };

/** "Nova tarefa de follow-up" or, with `task`, "Editar tarefa". Render with a `key` so it starts fresh. */
export function FollowUpDialog({ target, today, onOpenChange, onSave }: {
  target: FollowUpTarget | null; today: string; onOpenChange: (o: boolean) => void; onSave: (title: string, dueOn: string) => Promise<void>;
}) {
  const [title, setTitle] = useState(target?.task?.title ?? "");
  const [dueOn, setDueOn] = useState(() => target?.task?.dueOn ?? addDaysOrEmpty(today, 1));
  const [busy, setBusy] = useState(false);
  const [tried, setTried] = useState(false);
  if (!target) return null;
  const editing = !!target.task;
  const error = followUpError(title, dueOn, today, editing);
  const save = async () => {
    setTried(true);
    if (error) return;
    setBusy(true);
    try { await onSave(title.trim(), dueOn); onOpenChange(false); } catch { /* toast */ } finally { setBusy(false); }
  };
  return (
    <Dialog open onOpenChange={onOpenChange} title={editing ? "Editar tarefa de follow-up" : "Nova tarefa de follow-up"} description={target.name}
      footer={<><Button variant="secondary" onClick={() => onOpenChange(false)}>Cancelar</Button><Button disabled={busy} onClick={save}>{editing ? "Salvar tarefa" : "Criar tarefa"}</Button></>}>
      <div className="flex flex-col gap-3">
        <Field label="Título" htmlFor="fu-t" error={tried && !title.trim() ? error ?? undefined : undefined}>
          <TextInput id="fu-t" value={title} maxLength={200} placeholder="Ex.: Mandar horários para a AT" onChange={(e) => setTitle(e.target.value)} />
        </Field>
        <Field label="Data" htmlFor="fu-d" error={title.trim() && error ? error : undefined}>
          <TextInput id="fu-d" type="date" min={editing ? undefined : today} value={dueOn} onChange={(e) => setDueOn(e.target.value)} />
        </Field>
      </div>
    </Dialog>
  );
}
