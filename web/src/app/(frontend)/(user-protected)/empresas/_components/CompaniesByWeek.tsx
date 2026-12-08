'use client';

import { useState } from "react";
import { Pencil, Building2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge, EmptyState, Select, Table, TableWrap, Td, Th, Tr } from "@/components/app/ui";
import { weekCode } from "@/lib/period-label";
import { ddmm } from "@/lib/date-only";
import { groupByWeek } from "../_utils/companies";
import type { Prospection, WeekOption } from "../actions/companies";

const ARTICLE = { FEMININO: "a", MASCULINO: "o", SEM_ARTIGO: "sem" } as const;

/**
 * The hunter's companies by week. Selecting some lets them move to the week they were really
 * prospected (`weeks` = the weeks already started, newest first); without `onMove`, no selection.
 */
export function CompaniesByWeek({ list, currentWeek, target, weeks = [], onEdit, onMove }: {
  list: Prospection[]; currentWeek: number | null; target: number | null; weeks?: WeekOption[];
  onEdit: (p: Prospection) => void; onMove?: (ids: string[], weekId: string) => Promise<void>;
}) {
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [to, setTo] = useState("");
  const [busy, setBusy] = useState(false);
  if (!list.length) return <EmptyState icon={Building2} title="Nenhuma empresa ainda" text="Cadastre as empresas que você prospectou no Sales Navigator." />;

  const toggle = (ids: string[], on: boolean) => setSelected((s) => {
    const n = new Set(s);
    ids.forEach((id) => (on ? n.add(id) : n.delete(id)));
    return n;
  });
  const move = async () => {
    if (!onMove) return;
    setBusy(true);
    try { await onMove([...selected], to); setSelected(new Set()); setTo(""); } catch { /* page shows the error */ } finally { setBusy(false); }
  };

  return (
    <>
      {onMove && selected.size > 0 && (
        <div role="region" aria-label="Mover empresas" className="sticky top-2 z-10 flex flex-wrap items-center gap-3 rounded-control border border-line bg-[#2A2825] px-4 py-2.5">
          <span className="text-[13px] font-semibold text-heading">{selected.size} {selected.size === 1 ? "selecionada" : "selecionadas"}</span>
          <label htmlFor="emp-move" className="text-[13px] text-muted-foreground">Mover para</label>
          <Select id="emp-move" className="w-auto" value={to} onChange={(e) => setTo(e.target.value)}>
            <option value="" disabled>Escolha a semana</option>
            {weeks.map((w) => <option key={w.id} value={w.id}>{weekCode(w.number)} · {ddmm(w.startsOn)}–{ddmm(w.endsOn)}</option>)}
          </Select>
          <Button size="sm" disabled={!to || busy} onClick={move}>Mover</Button>
          <Button size="sm" variant="ghost" onClick={() => setSelected(new Set())}>Limpar</Button>
        </div>
      )}
      {groupByWeek(list).map(({ week, items }) => {
        const ids = items.map((p) => p.id);
        const all = ids.every((id) => selected.has(id));
        const label = week ? weekCode(week) : "Sem semana";
        return (
          <section key={week ?? "none"} className="flex flex-col gap-2.5">
            <div className="flex items-baseline justify-between gap-3">
              <h2>{label}</h2>
              <span className="text-[13px] text-muted-foreground">{items.length} {items.length === 1 ? "empresa" : "empresas"}{week === currentWeek && target ? ` · meta ${target}` : ""}</span>
            </div>
            <TableWrap>
              <Table>
                <thead><tr>
                  {onMove && <Th><input type="checkbox" className="size-4 accent-ntec" aria-label={`Selecionar todas de ${label}`} checked={all} onChange={(e) => toggle(ids, e.target.checked)} /></Th>}
                  <Th>Empresa</Th><Th>Setor › subsetor</Th><Th>Porte</Th><Th>Artigo</Th><Th align="right">Contatos</Th><Th>Pendências</Th><Th />
                </tr></thead>
                <tbody>
                  {items.map((p) => (
                    <Tr key={p.id} selected={selected.has(p.id)}>
                      {onMove && <Td><input type="checkbox" className="size-4 accent-ntec" aria-label={`Selecionar ${p.company.name}`} checked={selected.has(p.id)} onChange={(e) => toggle([p.id], e.target.checked)} /></Td>}
                      <Td className="font-semibold text-heading">{p.company.name}</Td>
                      <Td>{p.company.sector.name}{p.company.subsector ? ` › ${p.company.subsector.name}` : ""}</Td>
                      <Td>{p.company.size?.label ?? <span className="text-subtle">—</span>}</Td>
                      <Td>{ARTICLE[p.company.gender]}</Td>
                      <Td align="right">{p.contacts}</Td>
                      <Td>{p.contacts === 0 && <Badge tone="warn">sem contatos</Badge>}</Td>
                      <Td align="right"><Button variant="ghost" size="icon-sm" aria-label={`Editar ${p.company.name}`} onClick={() => onEdit(p)}><Pencil /></Button></Td>
                    </Tr>
                  ))}
                </tbody>
              </Table>
            </TableWrap>
          </section>
        );
      })}
    </>
  );
}
