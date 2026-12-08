'use client';

import { useState } from "react";
import { Copy, Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge, EmptyState, Panel, Table, TableWrap, Td, TextInput, Th, Tr } from "@/components/app/ui";
import { weekCode } from "@/lib/period-label";
import { changedWeeks, currentWeekId, isPast, type WeekDraft } from "../_utils/weeks";
import type { WeekFields } from "../actions/cycles";

type Props = {
  cycleCode: string; editable: boolean; weeks: WeekDraft[]; today: string;
  /** Saves changed weeks one by one; resolves when done (the page shows errors). */
  onSave: (changes: ReturnType<typeof changedWeeks>) => Promise<void>;
  onAddNext: () => Promise<void>;
};

const num = (v: string) => (v === "" ? null : Math.max(0, Math.floor(Number(v))));

/** Weeks of a cycle: free dates (no overlap), N companies per hunter (B21), team AT goal (B22). */
export function WeeksEditor({ cycleCode, editable, weeks, today, onSave, onAddNext }: Props) {
  const [rows, setRows] = useState(weeks);
  const [busy, setBusy] = useState(false);
  // reset the edits when fresh data arrives (React's "adjust state on prop change" pattern)
  const [seen, setSeen] = useState(weeks);
  if (weeks !== seen) { setSeen(weeks); setRows(weeks); }
  const changes = changedWeeks(weeks, rows);
  const current = currentWeekId(weeks, today);
  const last = weeks.at(-1);

  const set = (id: string, patch: Partial<WeekFields>) => setRows((rs) => rs.map((r) => (r.id === id ? { ...r, ...patch } : r)));
  const run = async (fn: () => Promise<void>) => { setBusy(true); try { await fn(); } finally { setBusy(false); } };

  const addLabel = last ? `Criar ${weekCode(last.number + 1)} copiando ${weekCode(last.number)}` : "Criar S01";
  return (
    <Panel
      title={`${cycleCode} · semanas`}
      description="Datas livres, sem sobreposição. A meta de empresas vale igual para todos os hunters naquela semana."
      actions={editable && <Button variant="secondary" size="sm" disabled={busy} onClick={() => run(onAddNext)}>{last ? <Copy /> : <Plus />}{addLabel}</Button>}
    >
      {weeks.length === 0 ? (
        <EmptyState icon={Plus} title="Nenhuma semana ainda" text="Crie a S01; as próximas podem ser copiadas da anterior." />
      ) : (
        <TableWrap>
          <Table>
            <thead><tr><Th>Semana</Th><Th>Início</Th><Th>Fim</Th><Th>Reunião de Outbound</Th><Th align="right">Meta de empresas por hunter</Th><Th align="right">Meta de ATs da equipe</Th></tr></thead>
            <tbody>
              {rows.map((w) => {
                const lockDates = !editable || isPast(weeks.find((o) => o.id === w.id) ?? w, today);
                return (
                  <Tr key={w.id} selected={w.id === current}>
                    <Td className="font-semibold whitespace-nowrap text-heading">{weekCode(w.number)} {w.id === current && <Badge tone="primary">atual</Badge>}</Td>
                    <Td><TextInput type="date" className="h-[30px] w-[150px]" value={w.startsOn} disabled={lockDates} aria-label={`Início ${weekCode(w.number)}`} onChange={(e) => set(w.id, { startsOn: e.target.value })} /></Td>
                    <Td><TextInput type="date" className="h-[30px] w-[150px]" value={w.endsOn} disabled={lockDates} aria-label={`Fim ${weekCode(w.number)}`} onChange={(e) => set(w.id, { endsOn: e.target.value })} /></Td>
                    <Td><TextInput type="date" className="h-[30px] w-[150px]" value={w.meetingOn ?? ""} disabled={lockDates} aria-label={`Reunião ${weekCode(w.number)}`} onChange={(e) => set(w.id, { meetingOn: e.target.value || null })} /></Td>
                    <Td align="right"><TextInput type="number" min={0} className="ml-auto h-[30px] w-[80px] text-right" value={w.companyTarget ?? ""} disabled={!editable} aria-label={`Meta de empresas ${weekCode(w.number)}`} onChange={(e) => set(w.id, { companyTarget: num(e.target.value) })} /></Td>
                    <Td align="right"><TextInput type="number" min={0} className="ml-auto h-[30px] w-[80px] text-right" value={w.atTarget ?? ""} disabled={!editable} aria-label={`Meta de ATs ${weekCode(w.number)}`} onChange={(e) => set(w.id, { atTarget: num(e.target.value) })} /></Td>
                  </Tr>
                );
              })}
            </tbody>
          </Table>
        </TableWrap>
      )}
      {editable && weeks.length > 0 && (
        <div className="mt-3 flex items-center justify-between gap-3">
          <span className="text-[13px] text-muted-foreground">Semanas passadas têm as datas travadas; as metas ainda podem ser corrigidas.</span>
          <div className="flex gap-2">
            {changes.length > 0 && <Button variant="secondary" disabled={busy} onClick={() => setRows(weeks)}>Descartar</Button>}
            <Button disabled={!changes.length || busy} onClick={() => run(() => onSave(changes))}>
              Salvar semanas{changes.length ? ` (${changes.length})` : ""}
            </Button>
          </div>
        </div>
      )}
    </Panel>
  );
}
