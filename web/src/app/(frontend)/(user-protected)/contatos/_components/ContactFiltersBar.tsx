'use client';

import type { ApproachStatus } from "@/generated/prisma/enums";
import { weekCode } from "@/lib/period-label";
import type { ContactFilters } from "../_utils/contacts";

import { Search } from "lucide-react";
import { Checkbox, Select, TextInput } from "@/components/app/ui";

const STATUS: [ApproachStatus, string][] = [
  ["WAITING", "Aguardando início"], ["IN_CADENCE", "Em cadência"], ["CONVERSATION", "Em conversa"],
  ["AT_BOOKED", "AT marcada"], ["DONE", "Concluído"], ["DISCARDED", "Descartado"],
];

/** Contatos filters (prototype .filters). "Hunter" only for leadership. */
export function ContactFiltersBar({ value, onChange, weeks, hunters }: {
  value: ContactFilters; onChange: (f: ContactFilters) => void;
  weeks: { id: string; number: number }[]; hunters?: { id: string; name: string }[];
}) {
  const set = <K extends keyof ContactFilters>(k: K, v: ContactFilters[K]) => onChange({ ...value, [k]: v });
  return (
    <div className="flex flex-wrap items-center gap-2">
      <div className="relative min-w-[220px] flex-1">
        <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-subtle" aria-hidden />
        <TextInput className="pl-9" placeholder="Buscar por nome ou empresa" aria-label="Buscar" value={value.q} onChange={(e) => set("q", e.target.value)} />
      </div>
      <Select className="w-auto" aria-label="Situação" value={value.status} onChange={(e) => set("status", e.target.value as ContactFilters["status"])}>
        <option value="">Situação: todas (sem descartados)</option>
        {STATUS.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
      </Select>
      <Select className="w-auto" aria-label="Resposta" value={value.response} onChange={(e) => set("response", e.target.value as ContactFilters["response"])}>
        <option value="">Resposta: todas</option><option value="POSITIVE">Positiva</option><option value="NEGATIVE">Negativa</option><option value="NONE">Sem resposta</option>
      </Select>
      <Select className="w-auto" aria-label="Pendência" value={value.pending} onChange={(e) => set("pending", e.target.value as ContactFilters["pending"])}>
        <option value="">Pendência: todas</option><option value="company">Sem empresa</option><option value="jobTitle">Sem cargo</option><option value="phone">Sem telefone</option>
      </Select>
      <Select className="w-auto" aria-label="Importação" value={value.weekId} onChange={(e) => set("weekId", e.target.value)}>
        <option value="">Importação: todas</option>
        {weeks.map((w) => <option key={w.id} value={w.id}>Importados em {weekCode(w.number)}</option>)}
      </Select>
      {hunters && (
        <Select className="w-auto" aria-label="Hunter" value={value.memberId} onChange={(e) => set("memberId", e.target.value)}>
          <option value="">Hunter: todos</option>
          {hunters.map((h) => <option key={h.id} value={h.id}>{h.name}</option>)}
        </Select>
      )}
      <Checkbox label="Com retomada" className="whitespace-nowrap text-[13px]" checked={value.resumption} onChange={(e) => set("resumption", e.target.checked)} />
    </div>
  );
}
