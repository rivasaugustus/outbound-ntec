import Link from "next/link";
import type { FullPanel } from "../actions/painel";
import { plural } from "../_utils/painel";
import { ddmm } from "@/lib/date-only";

import { ArrowRight } from "lucide-react";
import { Avatar } from "@/components/app/Avatar";
import { cn } from "@/lib/utils";

function Kpi({ href, label, value, foot, alert }: { href?: string; label: string; value: React.ReactNode; foot: React.ReactNode; alert?: boolean }) {
  const cls = cn("flex flex-col gap-1 rounded-card border border-raised-border bg-raised px-4 py-3.5 no-underline",
    alert && "bg-[linear-gradient(90deg,var(--color-danger-soft),transparent_60%)] shadow-[inset_2px_0_0_var(--color-danger)]");
  const body = (
    <>
      <span className={cn("text-[12.5px] font-[550] text-muted-foreground", alert && "text-danger-text")}>{label}</span>
      <span className="text-[32px] leading-[38px] font-bold text-heading tabular-nums">{value}</span>
      <span className="inline-flex items-center gap-1 text-[12.5px] text-muted-foreground">{foot}</span>
    </>
  );
  return href ? <Link href={href} className={cls}>{body}</Link> : <div className={cls}>{body}</div>;
}

/** Q10, Q11, Q12 and Q2 in four cards. */
export function PanelKpis({ p }: { p: FullPanel }) {
  const best = p.hunterOfWeek;
  return (
    <div className="grid grid-cols-2 gap-3">
      <Kpi href="/ats" label="ATs que avançaram" value={p.advanced.count} foot={`de ${p.advanced.of} · Aprofundamento ou Proposta`} />
      {/* retomadas and the reconciliation queue are numbers of now: only for the current week */}
      {p.current && <Kpi href="/retomadas" label="Retomadas na semana" value={p.resumptions.dueThisWeek}
        foot={<>vencem até {ddmm(p.week.endsOn)}{p.resumptions.overdue > 0 && <span className="text-danger-text"> · {p.resumptions.overdue} vencidas</span>}<ArrowRight className="size-3.5" aria-hidden /></>} />}
      {p.current && <Kpi href="/conciliacao" label="Na fila de conciliação" value={p.reconciliation} alert={p.reconciliation > 0} foot={<>Conciliar<ArrowRight className="size-3.5" aria-hidden /></>} />}
      <Kpi label="Hunter da semana"
        value={best ? <span className="mt-1 flex items-center gap-2 text-base leading-6"><Avatar memberId={best.memberId} name={best.name} size="lg" /><b className="text-heading">{best.name}</b></span> : <span className="text-base text-subtle">{p.current ? "Ninguém ainda" : "Ninguém"}</span>}
        foot={best ? `Nota ${best.score.toFixed(1).replace(".", ",")} · ${plural(best.M, "AT marcada", "ATs marcadas")}` : p.current ? "Aparece com a primeira AT da semana" : "Nenhuma AT nesta semana"} />
    </div>
  );
}
