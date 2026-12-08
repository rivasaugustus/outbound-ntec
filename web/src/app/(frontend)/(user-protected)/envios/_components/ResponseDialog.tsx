'use client';

import { useState } from "react";
import { CircleCheck, CircleX } from "lucide-react";
import type { ResponseKind } from "@/generated/prisma/enums";
import type { TrackStep } from "../actions/envios";
import { replyOptions } from "../_utils/envios";
import { cn } from "@/lib/utils";

import { Button } from "@/components/ui/button";
import { Dialog, Field, Select, TextInput } from "@/components/app/ui";

export type ReplyTarget = { approachId: string; name: string; role: string; track: TrackStep[] };

/** "Registrar resposta" (prototype 5.4). Render with a `key` so it starts fresh. */
export function ResponseDialog({ target, today, onOpenChange, onSave }: {
  target: ReplyTarget | null; today: string; onOpenChange: (o: boolean) => void;
  onSave: (kind: ResponseKind, respondedOn: string, originStep: number) => Promise<void>;
}) {
  const opts = replyOptions(target?.track ?? []);
  const [kind, setKind] = useState<ResponseKind>("POSITIVE");
  const [date, setDate] = useState(today);
  const [step, setStep] = useState(opts.initial);
  const [busy, setBusy] = useState(false);
  if (!target) return null;
  const save = async () => { setBusy(true); try { await onSave(kind, date, step); onOpenChange(false); } catch { /* toast */ } finally { setBusy(false); } };
  const card = (k: ResponseKind, Icon: typeof CircleCheck, title: string, sub: string) => (
    <label className={cn("flex cursor-pointer items-center gap-2.5 rounded-card border px-3.5 py-3 text-[13.5px] font-semibold text-heading", kind === k ? (k === "NEGATIVE" ? "border-danger-line bg-danger-soft" : "border-ntec-text bg-ntec-soft") : "border-line")}>
      <input type="radio" name="resp-kind" value={k} checked={kind === k} onChange={() => setKind(k)} className="sr-only" />
      <Icon className="size-5" aria-hidden /><span>{title}<br /><span className="text-xs font-semibold text-muted-foreground">{sub}</span></span>
    </label>
  );
  return (
    <Dialog open onOpenChange={onOpenChange} title="Registrar resposta" description={`${target.name}${target.role ? ` · ${target.role}` : ""}`}
      footer={<><Button variant="secondary" onClick={() => onOpenChange(false)}>Cancelar</Button><Button disabled={busy || !date || date > today} onClick={save}>Registrar resposta</Button></>}>
      <fieldset className="flex flex-col gap-2">
        <legend className="mb-1.5 text-[13px] font-semibold text-heading">Como foi a resposta?</legend>
        <div className="grid grid-cols-2 gap-2.5">
          {card("POSITIVE", CircleCheck, "Positiva", "Vai para Conversas")}
          {card("NEGATIVE", CircleX, "Negativa", "Encerra a abordagem")}
        </div>
      </fieldset>
      <div className="mt-3 grid gap-3 sm:grid-cols-2">
        <Field label="Data" htmlFor="rs-d" error={date > today ? "Não pode ser depois de hoje" : undefined}>
          <TextInput id="rs-d" type="date" max={today} value={date} onChange={(e) => setDate(e.target.value)} />
        </Field>
        <Field label="Em qual toque veio a resposta" htmlFor="rs-s" hint="Pré-selecionado com o último toque enviado.">
          <Select id="rs-s" value={step} onChange={(e) => setStep(Number(e.target.value))}>
            {opts.options.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
          </Select>
        </Field>
      </div>
    </Dialog>
  );
}
