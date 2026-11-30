'use client';

import { ChannelBadge, Select, Table, TableWrap, Td, Th, Tr } from "@/components/app/ui";
import { cn } from "@/lib/utils";
import { cellState, type CellState, type Column } from "../_utils/matrix";
import type { Step, Template } from "../actions/cadence";

const CELL: Record<CellState, { label: string; cls: string }> = {
  own: { label: "própria", cls: "bg-chip text-[#E2E0DC] before:size-1.5 before:rounded-full before:bg-ntec-text" },
  inherited: { label: "herdada", cls: "bg-transparent text-muted-foreground shadow-[inset_0_0_0_1px_var(--color-line-strong)]" },
  empty: { label: "falta texto", cls: "bg-warn-soft text-warn-text" },
};
type Opt = { id: string; label: string };

/** Which combinations have their own text. Order: subsetor(+persona) › setor(+persona) › persona › padrão. */
export function MessagesMatrix({ steps, templates, columns, selected, onSelect, pickers }: {
  steps: Step[]; templates: Template[]; columns: Column[]; selected: { step: number; col: string } | null;
  onSelect: (step: number, col: string) => void;
  pickers: { sectors: Opt[]; subsectors: Opt[]; personas: Opt[]; sector: string; subsector: string; persona: string; set: (k: "sector" | "subsector" | "persona", v: string) => void };
}) {
  const pick = (k: "sector" | "subsector" | "persona", label: string, opts: Opt[], value: string, none: string) => (
    <Select aria-label={label} className="h-[30px] w-auto text-[13px]" value={value} disabled={!opts.length} onChange={(e) => pickers.set(k, e.target.value)}>
      <option value="">{none}</option>
      {opts.map((o) => <option key={o.id} value={o.id}>{o.label}</option>)}
    </Select>
  );
  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-wrap gap-2">
        {pick("sector", "Setor", pickers.sectors, pickers.sector, "Escolha um setor")}
        {pick("subsector", "Subsetor", pickers.subsectors, pickers.subsector, "Sem subsetor")}
        {pick("persona", "Persona", pickers.personas, pickers.persona, "Sem persona")}
      </div>
      <TableWrap>
        <Table>
          <thead><tr><Th>Passo</Th>{columns.map((c) => <Th key={c.key}>{c.label}</Th>)}</tr></thead>
          <tbody>
            {steps.map((s) => (
              <Tr key={s.step}>
                <Td><ChannelBadge channel={s.channel} label={s.label} /></Td>
                {columns.map((c) => {
                  const st = CELL[cellState(templates, s.step, c)];
                  const on = selected?.step === s.step && selected.col === c.key;
                  return (
                    <Td key={c.key}>
                      <button type="button" onClick={() => onSelect(s.step, c.key)} aria-pressed={on} aria-label={`${s.label}, ${c.label}: ${st.label}`}
                        className={cn("inline-flex h-[22px] cursor-pointer items-center gap-[5px] rounded-full px-[9px] text-xs font-[550] before:content-[''] before:empty:hidden", st.cls, on && "outline-2 outline-offset-2 outline-ntec")}>
                        {st.label}
                      </button>
                    </Td>
                  );
                })}
              </Tr>
            ))}
          </tbody>
        </Table>
      </TableWrap>
    </div>
  );
}
