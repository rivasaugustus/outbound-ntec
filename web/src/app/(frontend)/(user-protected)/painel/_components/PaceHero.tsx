import type { Pace } from "../actions/painel";
import { paceText } from "../_utils/painel";
import { Signal } from "@/components/app/ui";

/** Half-ring gauge: one segment per AT of the target (prototype `gauge`). */
export function AtGauge({ done, target }: { done: number; target: number }) {
  const R = 92, r = 64, cx = 110, cy = 104;
  const pt = (a: number, rad: number) => `${(cx + rad * Math.cos(a)).toFixed(1)} ${(cy - rad * Math.sin(a)).toFixed(1)}`;
  return (
    <svg viewBox="0 0 220 112" width="220" height="112" role="img" aria-label={`${done} de ${target} ATs`}>
      {Array.from({ length: target }, (_, i) => {
        const a0 = Math.PI * (1 - i / target) - 0.03, a1 = Math.PI * (1 - (i + 1) / target) + 0.03;
        const on = i < done;
        return <path key={i} d={`M${pt(a0, R)} A${R} ${R} 0 0 1 ${pt(a1, R)} L${pt(a1, r)} A${r} ${r} 0 0 0 ${pt(a0, r)}Z`}
          className={on ? "fill-ntec-text" : "fill-well stroke-line-strong"} strokeDasharray={on ? undefined : "3 3"} />;
      })}
      <text x="110" y="96" textAnchor="middle" fontWeight="700" fontSize="34" className="fill-heading">{done}<tspan fontSize="16" className="fill-muted-foreground"> de {target}</tspan></text>
    </svg>
  );
}

/** Q3 "Estamos no ritmo da meta de ATs?" */
export function PaceHero({ pace, closed = false }: { pace: Pace; closed?: boolean }) {
  const t = paceText(pace, closed);
  return (
    <section aria-label="Ritmo da meta de ATs" className="flex flex-wrap items-center gap-5 rounded-card border border-outline bg-raised px-5 py-[18px]">
      {pace.target !== null && pace.target > 0
        ? <AtGauge done={Math.min(pace.done, pace.target)} target={pace.target} />
        : <b className="w-[220px] text-center text-5xl font-bold text-heading tabular-nums">{pace.done}</b>}
      <div className="flex min-w-[180px] flex-1 flex-col gap-1.5">
        <span className="text-[12.5px] font-[550] text-muted-foreground">{closed ? "Como a semana fechou na meta de ATs" : "Estamos no ritmo da meta de ATs?"}</span>
        <b className="text-[22px] leading-7 font-bold text-heading">{t.title}</b>
        {pace.signal && !closed && <Signal kind={pace.signal} />}
        <span className="text-[13px] text-muted-foreground">{t.detail}</span>
      </div>
    </section>
  );
}
