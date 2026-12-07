'use client';

import { useState } from "react";
import type { HunterScoreConfig } from "@/lib/outbound/hunter-score";
import { fromForm, toForm, type WeightsForm } from "../_utils/competicao";
import { Button } from "@/components/ui/button";
import { Dialog, Field, TextInput } from "@/components/app/ui";

const FIELDS: { key: keyof WeightsForm; label: string; hint?: string }[] = [
  { key: "wM", label: "Peso de AT marcada (M)" },
  { key: "wR", label: "Peso de AT realizada (R)" },
  { key: "wA", label: "Peso de aprofundamento (A)" },
  { key: "wP", label: "Peso de proposta (P)" },
  { key: "tBar", label: "Comparecimento esperado", hint: "Entre 0 e 1. Ex.: 0,82 = 82% das ATs agendadas acontecem." },
  { key: "k", label: "Suavização (K)", hint: "Quantas ATs \"imaginárias\" no comparecimento esperado entram na conta. Evita que 1 no-show derrube a semana." },
  { key: "capP", label: "Máximo de propostas por semana", hint: "Vazio = sem limite." },
];

/** LO edits the Hunter da Semana constants (PUT /api/metrics/hunter-week/config). Applies to every week shown. */
export function WeightsDialog({ config, onClose, onSave }: { config: HunterScoreConfig; onClose: () => void; onSave: (c: HunterScoreConfig) => Promise<void> }) {
  const [f, setF] = useState(() => toForm(config));
  const [busy, setBusy] = useState(false);
  const parsed = fromForm(f);
  const submit = async () => {
    if (!("config" in parsed)) return;
    setBusy(true);
    try { await onSave(parsed.config); onClose(); } catch { /* toast */ } finally { setBusy(false); }
  };
  return (
    <Dialog open onOpenChange={(o) => !o && onClose()} title="Editar pesos" description="Os novos pesos valem para as semanas abertas. Semanas que o LO já fechou mantêm os pesos do fechamento."
      footer={<><Button variant="secondary" onClick={onClose}>Cancelar</Button><Button disabled={!("config" in parsed) || busy} onClick={submit}>Salvar pesos</Button></>}>
      <div className="grid gap-3 sm:grid-cols-2">
        {FIELDS.map((x) => (
          <Field key={x.key} label={x.label} htmlFor={`hw-${x.key}`} hint={x.hint}>
            <TextInput id={`hw-${x.key}`} inputMode="decimal" value={f[x.key]} onChange={(e) => setF({ ...f, [x.key]: e.target.value })} />
          </Field>
        ))}
      </div>
      {"error" in parsed && <p role="alert" className="text-[13px] text-danger-text">{parsed.error}</p>}
    </Dialog>
  );
}
