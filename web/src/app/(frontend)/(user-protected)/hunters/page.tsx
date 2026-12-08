'use client';

import { useEvolution, usePanel, type FullPanel } from "./actions/hunters";
import { hunterRows, statusCounts } from "./_utils/hunters";
import { weekLabel } from "../painel/_utils/painel";

import { Users } from "lucide-react";
import { EmptyState, ErrorState, LoadingState, Stat } from "@/components/app/ui";
import { PageHeader } from "@/components/app/shell/PageHeader";
import { useApp } from "@/components/app/shell/AppContext";
import { HuntersView } from "./_components";

// Hunters (B6d, prototype 5.12): each hunter's week obligations for the header's week; the drawer
// shows the hunter's evolution in the cycle (Evolução series).
export default function HuntersPage() {
  const { period } = useApp();
  const panel = usePanel({ weekId: period.week?.id, cycleId: period.cycle?.id });
  const p = panel.data?.week ? (panel.data as FullPanel) : null;
  const evolution = useEvolution(p?.week.cycle.id);
  const c = p && statusCounts(hunterRows(p));

  return (
    <>
      <PageHeader
        title="Hunters"
        sub={p ? `Como cada hunter está cumprindo as obrigações em ${weekLabel(p.week)}${p.week.partial ? " · parcial" : ""}. Clique para ver a ficha.` : "Como cada hunter está cumprindo as obrigações da semana."}
        stats={c && c.total > 0 && (
          <>
            <Stat value={<>{c.ok}<small className="text-base text-muted-foreground"> de {c.total}</small></>} label="na meta" emphasis="lead" />
            <Stat value={c.late} label={c.late === 1 ? "com atraso" : "com atrasos"} emphasis={c.late > 0 ? "alert" : "none"} />
          </>
        )}
      />
      {panel.error ? <ErrorState onRetry={() => panel.mutate()} />
        : !panel.data ? <LoadingState rows={6} />
        : !p ? <EmptyState icon={Users} title="Nenhuma semana para mostrar" text="A tela aparece quando o ciclo tiver semanas cadastradas (Ciclos e semanas)." />
        : !p.hunters.length ? <EmptyState icon={Users} title="Nenhum hunter no ciclo" text="Cadastre os hunters do ciclo em Pessoas e papéis." />
        : <HuntersView p={p} evolution={evolution.data} />}
    </>
  );
}
