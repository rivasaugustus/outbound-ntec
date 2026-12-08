'use client';

import { useState } from "react";
import { blankForm, bodyOf, formOf, toggle, wk, type Form } from "../_utils/testes-ab";
import type { Experiment, ExperimentInput } from "../actions/testes-ab";
import { Button } from "@/components/ui/button";
import { Card, Checkbox, Dialog, Field, Select, Textarea, TextInput } from "@/components/app/ui";

type WeekOpt = { id: string; number: number };
type Person = { id: string; displayName: string };

/** Create or edit a test (LO). Hunters are chosen before the weeks are allocated (A5e). */
export function ExperimentDialog({ editing, weeks, hunters, onClose, onSave }: {
  editing: Experiment | null; weeks: WeekOpt[]; hunters: Person[]; onClose: () => void; onSave: (b: ExperimentInput) => Promise<void>;
}) {
  const [f, setF] = useState<Form>(() => (editing ? formOf(editing) : blankForm(weeks)));
  const [busy, setBusy] = useState(false);
  const parsed = bodyOf(f, weeks);
  const submit = async () => {
    if (!("body" in parsed)) return;
    setBusy(true);
    try { await onSave(parsed.body); onClose(); } catch { /* toast */ } finally { setBusy(false); }
  };
  const weekSelect = (id: string, key: "startWeekId" | "endWeekId") => (
    <Select id={id} value={f[key]} onChange={(e) => setF({ ...f, [key]: e.target.value })}>
      {weeks.map((w) => <option key={w.id} value={w.id}>{wk(w.number)}</option>)}
    </Select>
  );
  return (
    <Dialog open wide onOpenChange={(o) => !o && onClose()} title={editing ? "Editar teste A/B" : "Criar teste A/B"}
      description="As variantes usam a mesma estrutura de cadência; só o texto muda. Os hunters podem ser escolhidos antes da alocação."
      footer={<><Button variant="secondary" onClick={onClose}>Cancelar</Button><Button disabled={!("body" in parsed) || busy} onClick={submit}>{editing ? "Salvar teste" : "Criar teste"}</Button></>}>
      <div className="grid gap-3 sm:grid-cols-2">
        <div className="sm:col-span-2"><Field label="Nome" htmlFor="ab-n"><TextInput id="ab-n" placeholder="Ex.: Abertura com pergunta" value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} /></Field></div>
        <div className="sm:col-span-2"><Field label="Descrição" htmlFor="ab-d"><Textarea id="ab-d" rows={2} value={f.description} onChange={(e) => setF({ ...f, description: e.target.value })} /></Field></div>
        <Field label="Semana inicial" htmlFor="ab-s">{weekSelect("ab-s", "startWeekId")}</Field>
        <Field label="Semana final" htmlFor="ab-e">{weekSelect("ab-e", "endWeekId")}</Field>
      </div>
      <div className="grid gap-3 sm:grid-cols-2">
        {(["A", "B"] as const).map((label) => (
          <Card key={label}>
            <fieldset className="flex flex-col gap-2">
              <legend className="font-semibold text-heading">Variante {label}</legend>
              <span className="text-xs text-muted-foreground">{label === "A" ? "Mensagens: as atuais (padrão)." : "Mensagens: crie as da variante B em Cadência e mensagens."}</span>
              {hunters.length === 0 ? <span className="text-xs text-subtle">Nenhum hunter no ciclo.</span> : hunters.map((h) => (
                <Checkbox key={h.id} label={h.displayName} checked={f[label].includes(h.id)} onChange={() => setF(toggle(f, label, h.id))} />
              ))}
            </fieldset>
          </Card>
        ))}
      </div>
      {"error" in parsed && f.name.trim() !== "" && <p role="alert" className="text-[13px] text-danger-text">{parsed.error}</p>}
    </Dialog>
  );
}
