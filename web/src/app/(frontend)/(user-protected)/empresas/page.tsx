'use client';

import { useMemo, useState } from "react";
import toast from "react-hot-toast";

import { useDebounced } from "@/hooks/useDebounced";
import { moveProspections, registerCompanies, updateCompany, useCompanyPreview, useProspections, type Batch, type Prospection } from "./actions/companies";
import { useCycle } from "@/frontend/(user-protected)/ciclos/actions/cycles";
import { useCompanySizes, useSectorTree } from "@/frontend/(user-protected)/setores/actions/taxonomy";
import { movedMessage, registeredMessage, startedWeeks } from "./_utils/companies";
import { todayYmd } from "@/lib/date-only";
import { goalSignal } from "@/lib/goal-signal";
import { weekCode } from "@/lib/period-label";

import { ErrorState, LoadingState, Signal, Stat } from "@/components/app/ui";
import { PageHeader } from "@/components/app/shell/PageHeader";
import { useApp } from "@/components/app/shell/AppContext";
import { BatchRegister, CompaniesByWeek, EditCompanyDialog, type CompanyEdit } from "./_components";

const report = (e: unknown) => toast.error(e instanceof Error ? e.message : "Não foi possível salvar.");

// Empresas (hunter, B21): register the week's prospected companies; that is the prospecting obligation.
export default function EmpresasPage() {
  const { period } = useApp();
  const list = useProspections();
  const tree = useSectorTree();
  const sizes = useCompanySizes();
  const cycle = useCycle(period.cycle?.id ?? null);
  const [text, setText] = useState("");
  const debounced = useDebounced(text);
  const preview = useCompanyPreview(debounced);
  const [editing, setEditing] = useState<Prospection | null>(null);

  const weekId = period.week?.id ?? null;
  const target = period.week?.companyTarget ?? null;
  const thisWeek = (list.data ?? []).filter((p) => p.weekId === weekId).length;
  // the weeks a prospection can go to: already started, newest first (the hunter picks, B21)
  const weeks = useMemo(() => startedWeeks((cycle.data?.weeks ?? []).map((w) => ({ id: w.id, number: w.number, startsOn: w.startsOn, endsOn: w.endsOn })), todayYmd()), [cycle.data]);
  const label = (id: string) => weekCode(weeks.find((w) => w.id === id)?.number ?? 0);

  const onRegister = async (b: Batch) => {
    try {
      const res = await registerCompanies(b);
      const saved = res.filter((r) => r.status !== "skipped").length;
      const skipped = res.filter((r) => r.status === "skipped");
      const inThisWeek = b.weekId === weekId ? thisWeek + saved : thisWeek;
      if (saved) toast.success(registeredMessage(saved, label(b.weekId), inThisWeek, b.weekId === weekId ? target : null));
      if (skipped.length) toast.error(`${skipped.length} ignorada(s): ${skipped.map((s) => `${s.name} (${s.reason})`).join("; ")}`, { duration: 8000 });
      setText("");
      await list.mutate();
    } catch (e) { report(e); throw e; }
  };

  const onMove = async (ids: string[], to: string) => {
    try { const r = await moveProspections(ids, to); toast.success(movedMessage(r.moved, label(to))); await list.mutate(); } catch (e) { report(e); throw e; }
  };

  const onSave = async (id: string, v: CompanyEdit) => {
    try { await updateCompany(id, v); toast.success("Empresa atualizada."); await list.mutate(); } catch (e) { report(e); throw e; }
  };

  return (
    <>
      <PageHeader
        sub="Cadastre as empresas prospectadas na semana. É isso que mede a obrigação de prospecção."
        stats={target ? <>
          <Stat value={<>{thisWeek}<small className="text-[15px] font-semibold text-muted-foreground"> de {target}</small></>} label="empresas nesta semana" />
          <div className="text-right"><Signal kind={goalSignal(thisWeek, target)} /><span className="mt-1.5 block text-xs text-muted-foreground">meta de prospecção</span></div>
        </> : undefined}
      />
      {tree.data && sizes.data
        ? <BatchRegister text={text} onText={setText} preview={preview.data} loading={text !== debounced || preview.isLoading}
            tree={tree.data} sizes={sizes.data} weeks={weeks} onRegister={onRegister} />
        : <LoadingState rows={1} />}
      {list.error ? <ErrorState onRetry={() => list.mutate()} />
        : !list.data ? <LoadingState rows={3} />
        : <CompaniesByWeek list={list.data} currentWeek={period.week?.number ?? null} target={target} weeks={weeks} onEdit={setEditing} onMove={onMove} />}
      <EditCompanyDialog key={editing?.id ?? "none"} item={editing} tree={tree.data ?? []} sizes={sizes.data ?? []} onOpenChange={(o) => !o && setEditing(null)} onSave={onSave} />
    </>
  );
}
