import Link from "next/link";
import { pctText, plural, sectorLine, type HunterProfile, type HunterRow } from "../_utils/hunters";
import { Drawer, Signal } from "@/components/app/ui";
import { cn } from "@/lib/utils";

function Fact({ label, value, alert }: { label: string; value: React.ReactNode; alert?: boolean }) {
  return (
    <div className="rounded-xl bg-white/[.04] px-3 py-2">
      <b className={cn("block font-bold text-xl text-heading tabular-nums", alert && "text-danger-text")}>{value}</b>
      <span className="text-xs text-muted-foreground">{label}</span>
    </div>
  );
}

/** ATs per week of the cycle: one thin bar per week, the panel's week in the brand color. */
function WeekBars({ profile }: { profile: HunterProfile }) {
  return (
    <div role="img" aria-label={`ATs por semana: ${profile.weeks.map((w) => `${w.label} ${w.ats}`).join(", ")}`}
      className="grid h-[120px] items-end gap-1.5" style={{ gridTemplateColumns: `repeat(${profile.weeks.length}, minmax(0, 1fr))` }}>
      {profile.weeks.map((w) => (
        <div key={w.key} className="flex h-full flex-col items-center justify-end gap-1" title={`${w.label}: ${plural(w.ats, "AT", "ATs")}${w.partial ? " (parcial)" : ""}`}>
          <span className="text-xs font-semibold text-heading tabular-nums">{w.ats}</span>
          <div className={cn("w-full max-w-7 rounded-t-[4px]", w.current ? "bg-primary" : "bg-primary/25")} style={{ height: `${(w.ats / profile.maxAts) * 80 + 2}px` }} />
          <span className={cn("text-[11px]", w.current ? "font-semibold text-heading" : "text-subtle")}>{w.label}</span>
        </div>
      ))}
    </div>
  );
}

/** Hunter detail (prototype hunterDrawer): this week, evolution in the cycle, ATs of the cycle. */
export function HunterDrawer({ hunter, profile, onClose }: { hunter: HunterRow | null; profile: HunterProfile | null; onClose: () => void }) {
  if (!hunter) return null;
  const partial = profile?.weeks.some((w) => w.partial);
  return (
    <Drawer open onOpenChange={(o) => !o && onClose()} title={hunter.name} description={sectorLine(hunter)} actions={<Signal kind={hunter.status} />}>
      <section className="flex flex-col gap-2">
        <h3 className="text-sm font-semibold text-heading">Nesta semana</h3>
        <div className="grid grid-cols-3 gap-2">
          <Fact label="ATs marcadas" value={hunter.ats} />
          <Fact label="avançaram" value={hunter.advanced} />
          <Fact label={hunter.companyGoal === null ? "empresas" : `de ${hunter.companyGoal} empresas`} value={hunter.companies} />
          <Fact label="toques enviados" value={hunter.touches} />
          <Fact label="toques no dia" value={pctText(hunter.onTime.pct)} alert={hunter.onTime.pct !== null && hunter.onTime.pct < 80} />
          <Fact label="atrasados agora" value={hunter.lateToday} alert={hunter.lateToday > 0} />
          <Fact label="respostas" value={hunter.replies} />
          <Fact label="respostas positivas" value={hunter.positive} />
        </div>
      </section>
      <section className="flex flex-col gap-2">
        <h3 className="text-sm font-semibold text-heading">Evolução por semana</h3>
        {!profile ? <p className="text-[13px] text-muted-foreground">Carregando a evolução…</p> : profile.weeks.length === 0 ? <p className="text-[13px] text-muted-foreground">Sem semanas no ciclo.</p> : (
          <>
            <WeekBars profile={profile} />
            <p className="text-xs text-subtle">ATs marcadas por semana.{partial ? " A última semana ainda está em andamento." : ""}</p>
            <ul className="flex flex-col gap-1 text-[13px]" aria-label="Empresas e toques no dia por semana">
              {profile.weeks.map((w) => (
                <li key={w.key} className="flex justify-between gap-3 border-b border-line py-1 last:border-0">
                  <span className={cn(w.current ? "font-semibold text-heading" : "text-muted-foreground")}>{w.label}</span>
                  <span className="tabular-nums text-muted-foreground">{hunter.prospects ? `${w.companies} empresas · ` : ""}{pctText(w.onTime)} no dia</span>
                </li>
              ))}
            </ul>
          </>
        )}
      </section>
      <section className="flex flex-col gap-1">
        <h3 className="text-sm font-semibold text-heading">ATs do ciclo</h3>
        <p className="text-[13px] text-muted-foreground">
          {profile ? `${plural(profile.cycleAts, "AT", "ATs")} no ciclo · ${hunter.ats} nesta semana. ` : ""}
          <Link href="/ats" className="text-ntec-text underline-offset-2 hover:underline">Ver em ATs</Link>
        </p>
      </section>
    </Drawer>
  );
}
