'use client';

import { useRouter, useSearchParams } from "next/navigation";

import { usePanel, type FullPanel } from "./actions/painel";
import { headerStats, plural, weekLabel, weekOptions } from "./_utils/painel";

import { LayoutDashboard } from "lucide-react";
import { EmptyState, ErrorState, LoadingState, Select, Stat } from "@/components/app/ui";
import { PageHeader } from "@/components/app/shell/PageHeader";
import { useApp } from "@/components/app/shell/AppContext";
import { PanelView } from "./_components";

// Painel semanal (B6a, prototype 6): the 12 approved questions for one week (A5a API). The week
// is the header's by default; the picker shows any started week of the cycle (?semana=<number>).
export default function PainelPage() {
  const { period } = useApp();
  const router = useRouter();
  const params = useSearchParams();
  const chosen = Number(params.get("semana")) || null;

  // a chosen week goes by number in the header's cycle; otherwise the header's week
  const panel = usePanel(chosen && chosen !== period.week?.number ? { cycleId: period.cycle?.id, week: chosen } : { weekId: period.week?.id, cycleId: period.cycle?.id });
  const p = panel.data?.week ? (panel.data as FullPanel) : null;
  const s = p && headerStats(p);
  const options = p ? weekOptions(p.weeks, p.today) : [];

  const pick = (number: number) => {
    const q = new URLSearchParams(params);
    if (number === period.week?.number) q.delete("semana"); else q.set("semana", String(number));
    router.replace(`/painel${q.size ? `?${q}` : ""}`, { scroll: false });
  };

  const when = p && (p.current
    ? (p.week.partial ? ` · parcial, até ${p.today.slice(8, 10)}/${p.today.slice(5, 7)}` : "")
    : " · semana encerrada");

  return (
    <>
      <PageHeader
        title="Painel semanal"
        sub={p ? `Reunião de Outbound · ${weekLabel(p.week)}${when}` : "Reunião de Outbound"}
        stats={s && p && (
          <>
            <Stat value={s.target === null ? s.ats : <>{s.ats}<small className="text-base text-muted-foreground"> de {s.target}</small></>} label="ATs da semana" emphasis="lead" />
            {p.current && s.missing !== null && s.missing > 0 && <Stat value={s.missing} label={`faltam · ${plural(s.left, "dia útil", "dias úteis")}`} />}
            {p.current
              ? <Stat value={s.late} label="toques atrasados" emphasis={s.late > 0 ? "alert" : "none"} />
              : <Stat value={s.lateInWeek} label="toques enviados com atraso" />}
          </>
        )}
        actions={options.length > 1 && p && (
          <Select aria-label="Semana" className="w-auto" value={p.week.number} onChange={(e) => pick(Number(e.target.value))}>
            {options.map((o) => <option key={o.id} value={o.number}>{o.label}</option>)}
          </Select>
        )}
      />
      {panel.error ? <ErrorState onRetry={() => panel.mutate()} />
        : !panel.data ? <LoadingState rows={6} />
        : !p ? <EmptyState icon={LayoutDashboard} title="Nenhuma semana para mostrar" text="O painel aparece quando o ciclo tiver semanas cadastradas (Ciclos e semanas)." />
        : <PanelView p={p} />}
    </>
  );
}
