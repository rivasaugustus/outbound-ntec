'use client';

import { usePanel, type FullPanel } from "./actions/painel";
import { headerStats, plural, weekLabel } from "./_utils/painel";

import { LayoutDashboard } from "lucide-react";
import { EmptyState, ErrorState, LoadingState, Stat } from "@/components/app/ui";
import { PageHeader } from "@/components/app/shell/PageHeader";
import { useApp } from "@/components/app/shell/AppContext";
import { PanelView } from "./_components";

// Painel semanal (B6a, prototype 6): the 12 approved questions for the header's week (A5a API).
export default function PainelPage() {
  const { period } = useApp();
  const panel = usePanel({ weekId: period.week?.id, cycleId: period.cycle?.id });
  const p = panel.data?.week ? (panel.data as FullPanel) : null;
  const s = p && headerStats(p);

  return (
    <>
      <PageHeader
        title="Painel semanal"
        sub={p ? `Reunião de Outbound · ${weekLabel(p.week)}${p.week.partial ? ` · parcial, até ${panel.data!.today.slice(8, 10)}/${panel.data!.today.slice(5, 7)}` : ""}` : "Reunião de Outbound"}
        stats={s && (
          <>
            <Stat value={s.target === null ? s.ats : <>{s.ats}<small className="text-base text-muted-foreground"> de {s.target}</small></>} label="ATs da semana" emphasis="lead" />
            {s.missing !== null && s.missing > 0 && <Stat value={s.missing} label={`faltam · ${plural(s.left, "dia útil", "dias úteis")}`} />}
            <Stat value={s.late} label="toques atrasados" emphasis={s.late > 0 ? "alert" : "none"} />
          </>
        )}
      />
      {panel.error ? <ErrorState onRetry={() => panel.mutate()} />
        : !panel.data ? <LoadingState rows={6} />
        : !p ? <EmptyState icon={LayoutDashboard} title="Nenhuma semana para mostrar" text="O painel aparece quando o ciclo tiver semanas cadastradas (Ciclos e semanas)." />
        : <PanelView p={p} />}
    </>
  );
}
