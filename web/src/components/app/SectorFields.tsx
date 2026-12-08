'use client';

import { Field, Select } from "@/components/app/ui";

export type SectorTree = { id: string; name: string; active: boolean; subsectors: { id: string; name: string; active: boolean }[] }[];

/** Sector + optional subsector selects (active ones, plus the current value even if inactive). */
export function SectorFields({ tree, sectorId, subsectorId, onChange, idPrefix = "sf" }: {
  tree: SectorTree; sectorId: string; subsectorId: string; idPrefix?: string;
  onChange: (v: { sectorId: string; subsectorId: string }) => void;
}) {
  const sectors = tree.filter((s) => s.active || s.id === sectorId);
  const subs = tree.find((s) => s.id === sectorId)?.subsectors.filter((x) => x.active || x.id === subsectorId) ?? [];
  return (
    <>
      <Field label="Setor" htmlFor={`${idPrefix}-s`}>
        <Select id={`${idPrefix}-s`} value={sectorId} onChange={(e) => onChange({ sectorId: e.target.value, subsectorId: "" })}>
          <option value="">Escolha</option>
          {sectors.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
        </Select>
      </Field>
      <Field label="Subsetor" htmlFor={`${idPrefix}-ss`}>
        <Select id={`${idPrefix}-ss`} value={subsectorId} disabled={!subs.length} onChange={(e) => onChange({ sectorId, subsectorId: e.target.value })}>
          <option value="">Sem subsetor</option>
          {subs.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
        </Select>
      </Field>
    </>
  );
}
