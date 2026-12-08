'use client';

import { useState } from "react";

import { useEvolution, type Evolution } from "./actions/evolucao";
import { wk } from "./_utils/evolucao";

import { ChartLine } from "lucide-react";
import { EmptyState, ErrorState, LoadingState, Segmented, Stat } from "@/components/app/ui";
import { PageHeader } from "@/components/app/shell/PageHeader";
import { useApp } from "@/components/app/shell/AppContext";
import { HuntersView, LotsView, TeamView } from "./_components";

// Evolução (B6b, prototype): the cycle's weeks, team, per hunter or per lot (A5b API).
export default function EvolucaoPage() {
  const { period } = useApp();
  const [scope, setScope] = useState<"team" | "hunters" | "lots">("team");
  const evo = useEvolution(period.cycle?.id);
  const d = evo.data;
  const ready = d?.summary && d.weeks.length > 0 ? (d as Evolution & { summary: NonNullable<Evolution["summary"]> }) : null;

  return (
    <>
      <PageHeader
        sub={ready ? `NTec · Ciclo ${ready.cycle!.code}, de ${wk(ready.weeks[0].number)} a ${wk(ready.weeks.at(-1)!.number)} · como as métricas andam semana a semana` : "NTec · como as métricas andam semana a semana"}
        stats={ready && (
          <>
            <Stat value={ready.summary.ats} label="ATs no ciclo" emphasis="lead" />
            <Stat value={ready.summary.perWeek === null ? "—" : String(ready.summary.perWeek).replace(".", ",")} label="ATs por semana (média)" />
            {ready.summary.best && <Stat value={wk(ready.summary.best.number)} label={`melhor semana · ${ready.summary.best.ats} ATs`} />}
          </>
        )}
        actions={<Segmented label="Escopo" value={scope} onChange={setScope} options={[{ value: "team", label: "Equipe" }, { value: "hunters", label: "Por hunter" }, { value: "lots", label: "Por lote" }]} />}
      />
      {evo.error ? <ErrorState onRetry={() => evo.mutate()} />
        : !d ? <LoadingState rows={6} />
        : !ready ? <EmptyState icon={ChartLine} title="Ainda não há semanas" text="A evolução aparece quando o ciclo tiver semanas começadas (Ciclos e semanas)." />
        : scope === "team" ? <TeamView data={ready} /> : scope === "hunters" ? <HuntersView data={ready} /> : <LotsView data={ready} />}
    </>
  );
}
