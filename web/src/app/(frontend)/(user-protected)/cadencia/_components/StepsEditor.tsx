'use client';

import { useState } from "react";
import { Plus, TriangleAlert } from "lucide-react";
import type { Channel } from "@/generated/prisma/enums";
import { Button } from "@/components/ui/button";
import { Banner, ConfirmDialog, Select, Table, TableWrap, Td, TextInput, Th, Tr } from "@/components/app/ui";
import type { Step } from "../actions/cadence";

const CHANNELS: [Channel, string][] = [["LINKEDIN", "LinkedIn"], ["WHATSAPP", "WhatsApp"], ["CALL", "Ligação"], ["EMAIL", "E-mail"]];

/**
 * One cadence for everyone (B8). Steps keep their number forever (touches store it), so there is no
 * reordering or deleting (decided 2026-11-30): edit, deactivate, or add at the end.
 */
export function StepsEditor({ steps, inProgress, onSave }: { steps: Step[]; inProgress: number; onSave: (s: Step[]) => Promise<void> }) {
  const [rows, setRows] = useState(steps);
  const [seen, setSeen] = useState(steps);
  if (steps !== seen) { setSeen(steps); setRows(steps); }
  const [confirm, setConfirm] = useState(false);
  const dirty = JSON.stringify(rows) !== JSON.stringify(steps);
  const invalid = rows.some((r) => !r.label.trim()) || !rows.some((r) => r.active);
  const set = (i: number, p: Partial<Step>) => setRows((rs) => rs.map((r, j) => (j === i ? { ...r, ...p } : r)));
  const add = () => setRows((rs) => [...rs, { step: rs.length + 1, label: `Passo ${rs.length + 1}`, channel: "CALL", offsetBusinessDays: 1, active: true }]);

  return (
    <div className="flex flex-col gap-3">
      <Banner icon={<TriangleAlert />}>
        <b>Mudar a cadência vale para todos os contatos em andamento</b> ({inProgress} {inProgress === 1 ? "abordagem" : "abordagens"}). As datas futuras são recalculadas; toques já enviados não mudam.
      </Banner>
      <TableWrap>
        <Table>
          <thead><tr><Th>Ordem</Th><Th>Nome</Th><Th>Canal</Th><Th>Intervalo depois do anterior</Th><Th>Ativo</Th></tr></thead>
          <tbody>
            {rows.map((s, i) => (
              <Tr key={s.step} className={s.active ? "" : "opacity-60"}>
                <Td className="font-semibold text-heading">{s.step}</Td>
                <Td><TextInput className="h-[30px]" aria-label={`Nome do passo ${s.step}`} value={s.label} onChange={(e) => set(i, { label: e.target.value })} /></Td>
                <Td>
                  <Select className="h-[30px] text-[13px]" aria-label={`Canal do passo ${s.step}`} value={s.channel} onChange={(e) => set(i, { channel: e.target.value as Channel })}>
                    {CHANNELS.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
                  </Select>
                </Td>
                <Td>
                  <span className="flex items-center gap-1.5">
                    <TextInput type="number" min={0} className="h-[30px] w-[64px] text-right" aria-label={`Intervalo do passo ${s.step}`} value={s.offsetBusinessDays}
                      onChange={(e) => set(i, { offsetBusinessDays: Math.max(0, Math.floor(Number(e.target.value) || 0)) })} />
                    <span className="text-[13px] text-muted-foreground">{i === 0 ? "dias úteis depois do início" : "dias úteis"}</span>
                  </span>
                </Td>
                <Td>
                  <label className="inline-flex cursor-pointer items-center gap-2 text-[13px]">
                    <input type="checkbox" role="switch" className="size-4 accent-ntec" checked={s.active} onChange={(e) => set(i, { active: e.target.checked })} />{s.active ? "Ativo" : "Inativo"}
                  </label>
                </Td>
              </Tr>
            ))}
          </tbody>
        </Table>
      </TableWrap>
      <div className="flex items-center justify-between gap-3">
        <Button variant="secondary" onClick={add}><Plus />Adicionar passo</Button>
        <div className="flex gap-2">
          {dirty && <Button variant="secondary" onClick={() => setRows(steps)}>Descartar</Button>}
          <Button disabled={!dirty || invalid} onClick={() => setConfirm(true)}>Salvar cadência</Button>
        </div>
      </div>
      <ConfirmDialog open={confirm} onOpenChange={setConfirm} danger={false} confirmLabel="Salvar"
        title="Salvar a cadência?" text={`A mudança vale para as ${inProgress} abordagens em andamento. As datas dos próximos toques passam a seguir a nova cadência.`}
        onConfirm={() => onSave(rows)} />
    </div>
  );
}
