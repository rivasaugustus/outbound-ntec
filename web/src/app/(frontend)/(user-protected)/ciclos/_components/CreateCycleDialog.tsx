'use client';

import { useState } from "react";
import { CircleAlert } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, Field, Segmented, TextInput } from "@/components/app/ui";
import { overlapMessage, overlappingCycle } from "../_utils/cycles";
import type { NewCycle } from "../actions/cycles";
import type { CycleRow } from "../actions/types";

const empty = { code: "", kind: "CYCLE" as const, startsOn: "", endsOn: "" };

export function CreateCycleDialog({ open, onOpenChange, cycles, onCreate }: {
  open: boolean; onOpenChange: (o: boolean) => void; cycles: CycleRow[]; onCreate: (c: NewCycle) => Promise<void>;
}) {
  const [f, setF] = useState<{ code: string; kind: "CYCLE" | "HACKATHON"; startsOn: string; endsOn: string }>(empty);
  const [busy, setBusy] = useState(false);
  const clash = f.startsOn ? overlappingCycle(cycles, f.startsOn, f.endsOn || null) : null;
  const badRange = !!f.startsOn && !!f.endsOn && f.endsOn < f.startsOn;
  const ready = f.code.trim() && f.startsOn && !clash && !badRange;

  const close = (o: boolean) => { if (!o) setF(empty); onOpenChange(o); };
  const submit = async () => {
    setBusy(true);
    try {
      const name = f.kind === "HACKATHON" ? `Hackathon ${f.code.trim()}` : `Ciclo ${f.code.trim()}`;
      await onCreate({ code: f.code.trim(), name, kind: f.kind, startsOn: f.startsOn, endsOn: f.endsOn || null });
      close(false);
    } finally { setBusy(false); }
  };

  return (
    <Dialog open={open} onOpenChange={close} title="Criar ciclo" description="Começa como planejado. Ative quando os papéis estiverem atribuídos."
      footer={<><Button variant="secondary" onClick={() => close(false)}>Cancelar</Button><Button disabled={!ready || busy} onClick={submit}>Criar ciclo</Button></>}>
      <div className="grid gap-3 md:grid-cols-2">
        <Field label="Código" htmlFor="cy-c" hint="Ex.: 27.0 ou Hacka 27.0"><TextInput id="cy-c" value={f.code} onChange={(e) => setF({ ...f, code: e.target.value })} /></Field>
        <Field label="Tipo">
          <Segmented label="Tipo" value={f.kind} onChange={(kind) => setF({ ...f, kind })} options={[{ value: "CYCLE", label: "Ciclo" }, { value: "HACKATHON", label: "Hackathon" }]} />
        </Field>
        <Field label="Início" htmlFor="cy-s"><TextInput id="cy-s" type="date" value={f.startsOn} aria-invalid={!!clash} onChange={(e) => setF({ ...f, startsOn: e.target.value })} /></Field>
        <Field label="Fim" htmlFor="cy-e" hint="Pode ficar em branco." error={badRange ? "O fim vem antes do início." : undefined}>
          <TextInput id="cy-e" type="date" value={f.endsOn} onChange={(e) => setF({ ...f, endsOn: e.target.value })} />
        </Field>
      </div>
      {clash && <p role="alert" className="flex items-center gap-2 text-[13px] text-danger-text"><CircleAlert className="size-4" />{overlapMessage(clash)}</p>}
    </Dialog>
  );
}
