'use client';

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Checkbox, Dialog, Field, Select, TextInput } from "@/components/app/ui";
import { REASONS, type NewBlock } from "../actions/blocks";

const blank = { company: "", reason: REASONS[0] as string, other: "", until: "", forever: true, sectorId: "" };

export function NewBlockDialog({ open, onOpenChange, sectors, onCreate }: {
  open: boolean; onOpenChange: (o: boolean) => void; sectors: { id: string; name: string }[]; onCreate: (b: NewBlock) => Promise<void>;
}) {
  const [f, setF] = useState(blank);
  const [busy, setBusy] = useState(false);
  const reason = f.reason === "Outro" ? f.other.trim() : f.reason;
  const ready = f.company.trim() && reason && (f.forever || f.until);
  const close = (o: boolean) => { if (!o) setF(blank); onOpenChange(o); };
  const submit = async () => {
    setBusy(true);
    try {
      await onCreate({ companyName: f.company.trim(), reason, until: f.forever ? null : f.until, ...(f.sectorId ? { sectorId: f.sectorId } : {}) });
      close(false);
    } catch { /* toast */ } finally { setBusy(false); }
  };
  return (
    <Dialog open={open} onOpenChange={close} title="Novo bloqueio" description="Nenhum hunter poderá cadastrar esta empresa."
      footer={<><Button variant="secondary" onClick={() => close(false)}>Cancelar</Button><Button disabled={!ready || busy} onClick={submit}>Bloquear empresa</Button></>}>
      <Field label="Empresa" htmlFor="bl-c" hint="O nome é comparado sem acento, maiúscula e sufixos como Ltda.">
        <TextInput id="bl-c" placeholder="Nome da empresa" value={f.company} onChange={(e) => setF({ ...f, company: e.target.value })} />
      </Field>
      <Field label="Motivo" htmlFor="bl-r">
        <Select id="bl-r" value={f.reason} onChange={(e) => setF({ ...f, reason: e.target.value })}>{REASONS.map((r) => <option key={r}>{r}</option>)}</Select>
      </Field>
      {f.reason === "Outro" && <Field label="Qual motivo?" htmlFor="bl-o"><TextInput id="bl-o" value={f.other} onChange={(e) => setF({ ...f, other: e.target.value })} /></Field>}
      <Field label="Até quando" htmlFor="bl-u">
        <TextInput id="bl-u" type="date" disabled={f.forever} value={f.until} onChange={(e) => setF({ ...f, until: e.target.value })} />
        <Checkbox label="Sem prazo" checked={f.forever} onChange={(e) => setF({ ...f, forever: e.target.checked })} />
      </Field>
      <Field label="Setor (só se a empresa ainda não estiver cadastrada)" htmlFor="bl-s">
        <Select id="bl-s" value={f.sectorId} onChange={(e) => setF({ ...f, sectorId: e.target.value })}>
          <option value="">—</option>{sectors.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
        </Select>
      </Field>
    </Dialog>
  );
}
