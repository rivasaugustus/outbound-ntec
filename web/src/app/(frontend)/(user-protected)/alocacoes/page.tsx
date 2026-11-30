'use client';

import { useMemo, useState } from "react";
import toast from "react-hot-toast";
import { Copy, Users } from "lucide-react";

import { useCycle, useCycles } from "@/frontend/(user-protected)/ciclos/actions/cycles";
import { usePeople } from "@/frontend/(user-protected)/pessoas/actions/people";
import { currentWeekId } from "@/frontend/(user-protected)/ciclos/_utils/weeks";
import { copyAllocations, removeAllocation, setAllocation, useAllocations, useSectors } from "./actions/allocations";
import { cellKey, indexAllocations, isProspector, visibleWeeks } from "./_utils/grid";
import { isoDate, todayYmd } from "@/lib/date-only";
import { weekCode } from "@/lib/period-label";

import { Button } from "@/components/ui/button";
import { EmptyState, ErrorState, LoadingState, toastUndo } from "@/components/app/ui";
import { CyclePicker, defaultCycleId } from "@/components/app/CyclePicker";
import { PageHeader } from "@/components/app/shell/PageHeader";
import { AllocationDialog, AllocationGrid, type AllocationChoice, type GridHunter, type GridWeek } from "./_components";

// Alocações (LO): each hunter's sector per week (B3, §7). Analysis by sector uses the company's sector (B19).
export default function AlocacoesPage() {
  const cycles = useCycles();
  const [picked, setPicked] = useState<string | null>(null);
  const cycleId = picked ?? defaultCycleId(cycles.data);
  const cycle = useCycle(cycleId);
  const people = usePeople(cycleId);
  const sectors = useSectors();
  const [editing, setEditing] = useState<{ hunter: GridHunter; week: GridWeek } | null>(null);

  const allWeeks = useMemo(() => (cycle.data?.weeks ?? []).map((w) => ({ id: w.id, number: w.number, startsOn: isoDate(w.startsOn) })), [cycle.data]);
  const current = currentWeekId(allWeeks, todayYmd());
  const weeks = visibleWeeks(allWeeks, current);
  const alloc = useAllocations(weeks.map((w) => w.id));
  const cells = useMemo(() => indexAllocations(alloc.data ?? {}), [alloc.data]);
  const hunters = (people.data?.members ?? []).filter((p) => p.active && isProspector(p.roles));
  const editable = cycle.data?.status !== "CLOSED";
  const ci = weeks.findIndex((w) => w.id === current);
  const [from, to] = [weeks[ci], weeks[ci + 1]];

  const onSave = async (choice: AllocationChoice) => {
    const { hunter, week } = editing!;
    try {
      if (choice) await setAllocation(week.id, hunter.id, choice.sectorId, choice.subsectorId);
      else await removeAllocation(week.id, hunter.id);
      toast.success("Alocação salva.");
      await alloc.mutate();
    } catch (e) { toast.error(e instanceof Error ? e.message : "Não foi possível salvar."); throw e; }
  };

  const onCopy = async () => {
    const before = alloc.data?.[to.id] ?? [];
    try {
      await copyAllocations(to.id, from.id);
      await alloc.mutate();
      toastUndo(`${weekCode(to.number)} copiada de ${weekCode(from.number)}.`, async () => {
        try {
          await Promise.all(hunters.map((h) => removeAllocation(to.id, h.id).catch(() => null)));
          await Promise.all(before.map((a) => setAllocation(to.id, a.memberId, a.sectorId, a.subsectorId)));
          await alloc.mutate();
        } catch { toast.error("Não foi possível desfazer."); }
      });
    } catch (e) { toast.error(e instanceof Error ? e.message : "Não foi possível copiar."); }
  };

  const error = cycles.error || cycle.error || people.error || sectors.error || alloc.error;
  const loading = !cycle.data || !people.data || !sectors.data || (weeks.length > 0 && !alloc.data);
  return (
    <>
      <PageHeader
        sub="Setor de cada hunter por semana. Vários hunters podem estar no mesmo setor. A análise por setor usa o setor da empresa, não o da alocação."
        actions={<>
          {cycles.data && <CyclePicker cycles={cycles.data} value={cycleId} onChange={setPicked} />}
          {from && to && editable && <Button variant="outline" onClick={onCopy}><Copy />Copiar {weekCode(from.number)} para {weekCode(to.number)}</Button>}
        </>}
      />
      {error ? <ErrorState onRetry={() => { cycle.mutate(); people.mutate(); alloc.mutate(); }} />
        : loading ? <LoadingState rows={3} />
        : !weeks.length ? <EmptyState icon={Users} title="Este ciclo ainda não tem semanas" text="Crie as semanas em Ciclos e semanas." />
        : !hunters.length ? <EmptyState icon={Users} title="Nenhum hunter neste ciclo" text="O GC atribui os papéis em Pessoas e papéis." />
        : <AllocationGrid hunters={hunters} weeks={weeks} currentWeekId={current} cells={cells} editable={editable} onEdit={(hunter, week) => setEditing({ hunter, week })} />}

      <AllocationDialog
        key={editing ? cellKey(editing.week.id, editing.hunter.id) : "none"}
        title={editing ? `${editing.hunter.displayName} · ${weekCode(editing.week.number)}` : null}
        current={editing ? cells.get(cellKey(editing.week.id, editing.hunter.id)) : undefined}
        sectors={sectors.data ?? []} onOpenChange={(o) => !o && setEditing(null)} onSave={onSave}
      />
    </>
  );
}
