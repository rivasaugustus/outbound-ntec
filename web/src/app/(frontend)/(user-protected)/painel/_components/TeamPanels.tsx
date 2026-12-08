import type { FullPanel } from "../actions/painel";
import { lateRows, onTimeLow, pctOf, plural, SEVERITY, weekLateRows } from "../_utils/painel";
import { Badge, GoalMeter, Panel, Signal } from "@/components/app/ui";
import { Avatar } from "@/components/app/Avatar";
import { cn } from "@/lib/utils";

/** Q5: who is late in the cadence now, with this week's % on time. */
export function LatePanel({ p }: { p: FullPanel }) {
  if (!p.current) return <WeekLatePanel p={p} />;
  const rows = lateRows(p.hunters);
  return (
    <Panel title="Quem está atrasado na cadência?" description="Atrasados agora e % de toques feitos no dia na semana.">
      {rows.length === 0
        ? <p className="text-[13px] text-muted-foreground">Ninguém com toque atrasado agora.</p>
        : (
          <ul className="flex flex-col gap-1.5" aria-label="Hunters com atraso">
            {rows.map((h) => {
              const sev = SEVERITY[h.severity ?? "low"];
              return (
                <li key={h.memberId} className="flex items-center justify-between gap-3 rounded-lg bg-well px-3 py-2">
                  <span className="flex items-center gap-2.5">
                    <Badge tone={sev.tone} className="w-[58px] justify-center">{sev.label}</Badge>
                    <Avatar memberId={h.memberId} name={h.name} /><b className="text-heading">{h.name}</b>
                    <span className="text-[13px] text-muted-foreground">{plural(h.lateToday, "atrasado hoje", "atrasados hoje")}</span>
                  </span>
                  <span className={cn("text-[13px]", onTimeLow(h.onTime) ? "text-danger-text" : "text-muted-foreground")}>{pctOf(h.onTime)} no dia</span>
                </li>
              );
            })}
          </ul>
        )}
    </Panel>
  );
}

/** Q5 for a week already over: who sent touches late during it (there is no "now" for it). */
function WeekLatePanel({ p }: { p: FullPanel }) {
  const rows = weekLateRows(p.hunters);
  return (
    <Panel title="Quem atrasou na cadência?" description="Toques enviados depois do dia previsto, nesta semana.">
      {rows.length === 0
        ? <p className="text-[13px] text-muted-foreground">Ninguém enviou toque atrasado nesta semana.</p>
        : (
          <ul className="flex flex-col gap-1.5" aria-label="Hunters com atraso na semana">
            {rows.map((h) => (
              <li key={h.memberId} className="flex items-center justify-between gap-3 rounded-lg bg-well px-3 py-2">
                <span className="flex items-center gap-2.5">
                  <Avatar memberId={h.memberId} name={h.name} /><b className="text-heading">{h.name}</b>
                  <span className="text-[13px] text-muted-foreground">{plural(h.lateTouches, "toque atrasado", "toques atrasados")} de {h.touches}</span>
                </span>
                <span className={cn("text-[13px]", onTimeLow(h.onTime) ? "text-danger-text" : "text-muted-foreground")}>{pctOf(h.onTime)} no dia</span>
              </li>
            ))}
          </ul>
        )}
    </Panel>
  );
}

/** Q6: did everyone prospect N companies? (ingressantes after the hackathon have no target) */
export function ProspectionPanel({ p }: { p: FullPanel }) {
  const target = p.week.companyTarget;
  const rows = p.hunters.filter((h) => h.prospects);
  return (
    <Panel title="Todo mundo cumpriu a prospecção?" description={target === null ? "Sem meta de empresas nesta semana." : `Meta de ${target} empresas por hunter nesta semana.`}>
      <ul className="flex flex-col gap-2" aria-label="Prospecção por hunter">
        {rows.map((h) => (
          <li key={h.memberId} className="grid grid-cols-[130px_minmax(0,1fr)_70px_90px] items-center gap-3">
            <span className="flex items-center gap-2"><Avatar memberId={h.memberId} name={h.name} /><b className="truncate text-[13px] text-heading">{h.name}</b></span>
            {target !== null ? <GoalMeter value={h.companies} goal={target} tone="auto" /> : <span />}
            <span className="text-[13px] tabular-nums">{target !== null ? `${h.companies} de ${target}` : plural(h.companies, "empresa", "empresas")}</span>
            {h.prospection ? <Signal kind={h.prospection} /> : <span />}
          </li>
        ))}
      </ul>
    </Panel>
  );
}
