import { fmtScore } from "@/lib/outbound/hunter-score";
import { rankingBars, weeksLine } from "../_utils/competicao";
import type { CycleRow } from "../actions/competicao";
import { Avatar, Panel } from "@/components/app/ui";
import { cn } from "@/lib/utils";

/** Cycle ranking = sum of the weekly Notas (user decision 2026-12-05), one bar per hunter. */
export function CycleRanking({ rows, until }: { rows: CycleRow[]; until: string }) {
  const bars = rankingBars(rows);
  return (
    <Panel title="Ranking do ciclo" description={`Soma das Notas semanais até ${until}. Desempate: mais aprofundamentos e propostas, menos no-shows, mais ATs marcadas.`}>
      {bars.length === 0 ? <p className="text-[13px] text-muted-foreground">Ninguém pontuou ainda neste ciclo.</p> : (
        <ol className="flex flex-col gap-2.5" aria-label="Ranking do ciclo">
          {bars.map((r) => (
            <li key={r.memberId} className="grid grid-cols-[28px_minmax(120px,170px)_minmax(0,1fr)_auto] items-center gap-3">
              <b className="text-lg text-heading tabular-nums">{r.position}º</b>
              <span className="flex min-w-0 items-center gap-2"><Avatar memberId={r.memberId} name={r.name} /><b className="truncate text-[13.5px] text-heading">{r.name}</b></span>
              <div className="h-2 overflow-hidden rounded-full bg-white/[.08]" aria-hidden>
                <i className={cn("block h-full rounded-full", r.position === 1 ? "bg-primary" : "bg-primary/35")} style={{ width: `${r.pct}%` }} />
              </div>
              <span className="text-right text-[13px] whitespace-nowrap tabular-nums">
                <b className="text-heading">{fmtScore(r.score)}</b> <span className="text-muted-foreground">· {r.M} ATs · {weeksLine(r)}</span>
              </span>
            </li>
          ))}
        </ol>
      )}
    </Panel>
  );
}
