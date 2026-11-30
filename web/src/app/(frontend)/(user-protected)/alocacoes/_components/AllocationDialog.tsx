'use client';

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Dialog, Field, Select } from "@/components/app/ui";
import type { Allocation, SectorNode } from "../actions/allocations";

export type AllocationChoice = { sectorId: string; subsectorId: string | null } | null; // null = remove

/** Sector (and optional subsector) for one hunter in one week. Render with a `key` per cell. */
export function AllocationDialog({ title, current, sectors, onOpenChange, onSave }: {
  title: string | null; current: Allocation | undefined; sectors: SectorNode[];
  onOpenChange: (o: boolean) => void; onSave: (c: AllocationChoice) => Promise<void>;
}) {
  const [sectorId, setSectorId] = useState(current?.sectorId ?? "");
  const [subsectorId, setSubsectorId] = useState(current?.subsectorId ?? "");
  const [busy, setBusy] = useState(false);
  if (!title) return null;
  const active = sectors.filter((s) => s.active || s.id === current?.sectorId);
  const subs = active.find((s) => s.id === sectorId)?.subsectors.filter((x) => x.active || x.id === current?.subsectorId) ?? [];

  const save = async () => {
    setBusy(true);
    try { await onSave(sectorId ? { sectorId, subsectorId: subsectorId || null } : null); onOpenChange(false); } catch { /* page shows the error */ } finally { setBusy(false); }
  };

  return (
    <Dialog open onOpenChange={onOpenChange} title={title}
      footer={<><Button variant="secondary" onClick={() => onOpenChange(false)}>Cancelar</Button><Button disabled={busy || (!sectorId && !current)} onClick={save}>Salvar</Button></>}>
      <div className="grid gap-3 md:grid-cols-2">
        <Field label="Setor" htmlFor="al-s">
          <Select id="al-s" value={sectorId} onChange={(e) => { setSectorId(e.target.value); setSubsectorId(""); }}>
            <option value="">Sem alocação</option>
            {active.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
          </Select>
        </Field>
        <Field label="Subsetor (opcional)" htmlFor="al-ss">
          <Select id="al-ss" value={subsectorId} disabled={!subs.length} onChange={(e) => setSubsectorId(e.target.value)}>
            <option value="">Qualquer subsetor</option>
            {subs.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
          </Select>
        </Field>
      </div>
    </Dialog>
  );
}
