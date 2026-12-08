import type { FullPanel } from "../actions/painel";
import { highlights, plural } from "../_utils/painel";
import { EmptyState, Panel } from "@/components/app/ui";
import { ChartBar } from "lucide-react";

/** Q1 (sectors that booked most) and Q4 (what converts most in the cycle). */
export function SectorsPanel({ p }: { p: FullPanel }) {
  const max = Math.max(1, ...p.sectors.map((s) => s.ats));
  return (
    <Panel title="Quais setores mais marcaram AT?" description="ATs da semana pelo setor da empresa.">
      {p.sectors.length === 0
        ? <EmptyState icon={ChartBar} title="Nenhuma AT nesta semana" text="Os setores aparecem com a primeira AT." />
        : (
          <ul className="flex flex-col gap-2.5" aria-label="ATs por setor">
            {p.sectors.map((s) => (
              <li key={s.sectorId ?? "none"} className="grid grid-cols-[150px_minmax(0,1fr)_70px] items-center gap-3">
                <span className="truncate text-[13px] font-semibold text-heading">{s.name}</span>
                <div className="h-2 overflow-hidden rounded bg-white/[.08]"><i className={s.sectorId ? "block h-full rounded bg-ntec-text" : "block h-full rounded bg-white/30"} style={{ width: `${Math.max(2, (s.ats / max) * 100)}%` }} /></div>
                <span className="text-right text-[13px] tabular-nums text-heading">{plural(s.ats, "AT", "ATs")}</span>
              </li>
            ))}
          </ul>
        )}
      <div className="my-4 h-px bg-line" />
      <h3>Destaques do ciclo</h3>
      <p className="mt-0.5 mb-2.5 text-[13px] text-muted-foreground">O que está convertendo mais, com o volume.</p>
      <ul className="flex flex-col gap-1.5">
        {highlights(p).map((h) => (
          <li key={h.label} className="flex items-center justify-between gap-3 rounded-lg bg-well px-3 py-2">
            <span className="text-[13px] text-muted-foreground">{h.label}</span>
            <span className="text-right"><b className="text-heading">{h.value}</b> <span className="text-xs text-muted-foreground">{h.detail}</span></span>
          </li>
        ))}
      </ul>
    </Panel>
  );
}
