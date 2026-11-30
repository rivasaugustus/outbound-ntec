'use client';

import { Select } from "@/components/app/ui";

const STATUS = { PLANNED: "planejado", ACTIVE: "ativo", CLOSED: "encerrado" } as const;
type Option = { id: string; code: string; status: keyof typeof STATUS };

/** Pick which cycle a config screen shows (roles and allocations are per cycle). */
export function CyclePicker({ cycles, value, onChange }: { cycles: Option[]; value: string | null; onChange: (id: string) => void }) {
  return (
    <Select aria-label="Ciclo" className="h-[30px] w-auto min-w-[180px] text-[13px]" value={value ?? ""} onChange={(e) => onChange(e.target.value)}>
      {cycles.map((c) => <option key={c.id} value={c.id}>Ciclo {c.code} ({STATUS[c.status]})</option>)}
    </Select>
  );
}

/** Default selection: the active cycle, else the most recent (list comes newest first). */
export const defaultCycleId = (cycles: { id: string; status: string }[] | undefined) =>
  cycles?.find((c) => c.status === "ACTIVE")?.id ?? cycles?.[0]?.id ?? null;
