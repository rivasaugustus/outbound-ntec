'use client';

import { useState } from "react";
import toast from "react-hot-toast";
import { closeWeek, reopenWeek, saveScoreConfig, useCompetition } from "./actions/competicao";
import { csvLinks, heroWeek } from "./_utils/competicao";
import type { HunterScoreConfig } from "@/lib/outbound/hunter-score";

import { Download, Trophy } from "lucide-react";
import { fmtScore } from "@/lib/outbound/hunter-score";
import { Button } from "@/components/ui/button";
import { EmptyState, ErrorState, LoadingState, Stat } from "@/components/app/ui";
import { PageHeader } from "@/components/app/shell/PageHeader";
import { useApp } from "@/components/app/shell/AppContext";
import { CompetitionView, WeightsDialog } from "./_components";

// Competição (B6d, prototype 5.13): the weekly Hunter da Semana rankings of the header's cycle and
// the cycle ranking (sum of the weekly Notas). Leadership only; the LO edits the weights.
export default function CompeticaoPage() {
  const { period, me } = useApp();
  const comp = useCompetition(period.cycle?.id);
  const [editing, setEditing] = useState(false);
  const isLo = me.isAdmin || me.roles.includes("LO");
  const d = comp.data;
  const hero = d && heroWeek(d.weeks);
  const leader = d?.ranking[0];

  const save = async (config: HunterScoreConfig) => {
    try { await saveScoreConfig(config); toast.success("Pesos salvos. A competição foi recalculada."); await comp.mutate(); }
    catch (e) { toast.error(e instanceof Error ? e.message : "Não foi possível salvar."); throw e; }
  };

  const weekActions = isLo ? {
    onClose: async (weekId: string) => {
      try { await closeWeek(weekId); toast.success("Semana fechada. O resultado oficial não muda mais."); await comp.mutate(); }
      catch (e) { toast.error(e instanceof Error ? e.message : "Não foi possível fechar."); throw e; }
    },
    onReopen: async (weekId: string) => {
      try { await reopenWeek(weekId); toast.success("Semana reaberta. Ela volta a ser recalculada."); await comp.mutate(); }
      catch (e) { toast.error(e instanceof Error ? e.message : "Não foi possível reabrir."); throw e; }
    },
  } : undefined;

  return (
    <>
      <PageHeader
        title="Competição"
        sub={d?.cycle ? `Ranking individual · ${d.cycle.name}. Os hunters não veem esta tela.` : "Ranking individual. Os hunters não veem esta tela."}
        stats={d?.cycle && (
          <>
            {leader && <Stat value={leader.name.split(" ")[0]} label={`lidera o ciclo · ${fmtScore(leader.score)}`} emphasis="lead" />}
            {hero?.winner && <Stat value={hero.winner.name.split(" ")[0]} label={`hunter da S${String(hero.number).padStart(2, "0")}${hero.partial ? " (parcial)" : ""}`} />}
          </>
        )}
        actions={d?.cycle && csvLinks(d.cycle.id).map((l) => (
          <Button key={l.href} variant="outline" size="sm" asChild><a href={l.href} download><Download />{l.label}</a></Button>
        ))}
      />
      {comp.error ? <ErrorState onRetry={() => comp.mutate()} />
        : !d ? <LoadingState rows={6} />
        : !d.cycle || !d.weeks.length ? <EmptyState icon={Trophy} title="Nenhuma semana para mostrar" text="A competição aparece quando o ciclo tiver semanas começadas (Ciclos e semanas)." />
        : <CompetitionView data={d} onEditWeights={isLo ? () => setEditing(true) : undefined} weekActions={weekActions} />}
      {editing && d && <WeightsDialog config={d.config} onClose={() => setEditing(false)} onSave={save} />}
    </>
  );
}
