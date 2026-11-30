'use client';

import { useMemo, useState } from "react";
import toast from "react-hot-toast";
import { Plus } from "lucide-react";

import { activateCycle, closeCycle, createCycle, createWeek, deleteCycle, updateWeek, useCycle, useCyclePeople, useCycles, type NewCycle } from "./actions/cycles";
import { firstWeekOf, nextWeekFrom, toDraft, type changedWeeks } from "./_utils/weeks";
import { todayYmd } from "@/lib/date-only";
import { weekCode } from "@/lib/period-label";
import type { CycleRow } from "./actions/types";

import { Button } from "@/components/ui/button";
import { ConfirmDialog, ErrorState, LoadingState } from "@/components/app/ui";
import { PageHeader } from "@/components/app/shell/PageHeader";
import { CloseCycleZone, CreateCycleDialog, CyclePeople, CyclesTable, WeeksEditor } from "./_components";

const fail = (e: unknown) => toast.error(e instanceof Error ? e.message : "Não foi possível salvar.");

// Ciclos e semanas (LO): periods, their weeks and targets, activation and closing.
export default function CiclosPage() {
  const cycles = useCycles();
  const [picked, setPicked] = useState<string | null>(null);
  const selectedId = picked ?? cycles.data?.find((c) => c.status === "ACTIVE")?.id ?? cycles.data?.[0]?.id ?? null;
  const cycle = useCycle(selectedId);
  const people = useCyclePeople(selectedId);
  const [creating, setCreating] = useState(false);
  const [activating, setActivating] = useState<CycleRow | null>(null);
  const [removing, setRemoving] = useState<CycleRow | null>(null);
  const today = todayYmd();
  const weeks = useMemo(() => (cycle.data?.weeks ?? []).map(toDraft), [cycle.data]);

  const refresh = () => Promise.all([cycles.mutate(), cycle.mutate(), people.mutate()]);

  const onCreate = async (data: NewCycle) => {
    try { const c = await createCycle(data); toast.success(`${c.code} criado como planejado.`); setPicked(c.id); await cycles.mutate(); }
    catch (e) { fail(e); throw e; }
  };

  const onSaveWeeks = async (changes: ReturnType<typeof changedWeeks>) => {
    for (const c of changes) {
      try { await updateWeek(c.id, c.changes); }
      catch (e) { toast.error(`${weekCode(c.number)}: ${e instanceof Error ? e.message : "erro"}`); await refresh(); return; }
    }
    toast.success("Semanas salvas.");
    await refresh();
  };

  const onAddNext = async () => {
    if (!cycle.data) return;
    const last = weeks.at(-1);
    try { await createWeek(cycle.data.id, last ? nextWeekFrom(last) : firstWeekOf(cycle.data.startsOn)); toast.success(last ? `${weekCode(last.number + 1)} criada. Ajuste as datas se precisar.` : "S01 criada."); await refresh(); }
    catch (e) { fail(e); }
  };

  if (cycles.error) return <><PageHeader /><ErrorState onRetry={() => cycles.mutate()} /></>;
  const peopleCount = people.data?.length ?? 0;

  return (
    <>
      <PageHeader
        sub="Só um período ativo por vez. Ciclo e hackathon nunca acontecem ao mesmo tempo e as datas não podem se sobrepor."
        actions={<Button variant="light" onClick={() => setCreating(true)}><Plus />Criar ciclo</Button>}
      />
      {!cycles.data ? <LoadingState rows={3} /> : (
        <CyclesTable cycles={cycles.data} selectedId={selectedId} onSelect={setPicked} onActivate={setActivating} onDelete={setRemoving} />
      )}

      {cycle.data && (
        <>
          <WeeksEditor cycleCode={cycle.data.code} editable={cycle.data.status !== "CLOSED"} weeks={weeks} today={today} onSave={onSaveWeeks} onAddNext={onAddNext} />
          <CyclePeople people={people.data ?? []} />
          {cycle.data.status === "ACTIVE" && (
            <CloseCycleZone code={cycle.data.code} onClose={async () => {
              try { await closeCycle(cycle.data!.id); toast.success(`Ciclo ${cycle.data!.code} encerrado.`); await refresh(); } catch (e) { fail(e); }
            }} />
          )}
        </>
      )}

      <CreateCycleDialog open={creating} onOpenChange={setCreating} cycles={cycles.data ?? []} onCreate={onCreate} />
      <ConfirmDialog
        open={!!activating} onOpenChange={(o) => !o && setActivating(null)} danger={false} confirmLabel="Ativar"
        title={`Ativar o ${activating?.code ?? ""}?`}
        text={activating?.id === selectedId
          ? `A partir daqui só os papéis do ${activating?.code} valem: ${peopleCount} ${peopleCount === 1 ? "pessoa tem" : "pessoas têm"} papel nele. Quem não tiver papel cai em "Aguardando acesso".`
          : `A partir daqui só os papéis do ${activating?.code} valem. Confira em Pessoas e papéis antes de ativar.`}
        onConfirm={async () => {
          try { await activateCycle(activating!.id); toast.success(`${activating!.code} ativado.`); await refresh(); } catch (e) { fail(e); }
        }}
      />
      <ConfirmDialog
        open={!!removing} onOpenChange={(o) => !o && setRemoving(null)} confirmLabel="Excluir"
        title={`Excluir o ${removing?.code ?? ""}?`} text="O ciclo está planejado e vazio. Essa ação não pode ser desfeita."
        onConfirm={async () => {
          try { await deleteCycle(removing!.id); toast.success(`${removing!.code} excluído.`); if (picked === removing!.id) setPicked(null); await cycles.mutate(); } catch (e) { fail(e); }
        }}
      />
    </>
  );
}
