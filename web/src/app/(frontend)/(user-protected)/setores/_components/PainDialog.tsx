'use client';

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Dialog, Field, Textarea } from "@/components/app/ui";
import type { Subsector } from "../actions/taxonomy";

export const PAIN_MAX = 500;

/** The sector's pain, [DOR_DO_SETOR] in messages. Empty clears it. Render with a `key` so it starts from `target.pain`. */
export function PainDialog({ target, isSub, onOpenChange, onSave }: {
  target: Subsector | null; isSub: boolean; onOpenChange: (o: boolean) => void; onSave: (pain: string) => Promise<void>;
}) {
  const [pain, setPain] = useState(target?.pain ?? "");
  const [busy, setBusy] = useState(false);
  if (!target) return null;
  const save = async () => { setBusy(true); try { await onSave(pain.trim()); onOpenChange(false); } catch { /* toast */ } finally { setBusy(false); } };
  const hint = isSub ? "Vale para as empresas deste subsetor, no lugar da dor do setor." : "Vale para as empresas do setor; um subsetor pode ter a sua.";
  return (
    <Dialog open onOpenChange={onOpenChange} title={`Dor de ${target.name}`}
      footer={<><Button variant="secondary" onClick={() => onOpenChange(false)}>Cancelar</Button><Button disabled={busy || pain.length > PAIN_MAX} onClick={save}>Salvar</Button></>}>
      <Field label="Texto de [DOR_DO_SETOR]" htmlFor="pain" hint={`${hint} Vazio = sem dor (a mensagem avisa que falta). ${pain.length}/${PAIN_MAX}`}>
        <Textarea id="pain" rows={4} maxLength={PAIN_MAX} value={pain} placeholder="ex.: a fila de atendimento sem previsibilidade" onChange={(e) => setPain(e.target.value)} />
      </Field>
    </Dialog>
  );
}
