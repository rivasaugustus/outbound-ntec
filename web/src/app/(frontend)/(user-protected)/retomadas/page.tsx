'use client';

import { useState } from "react";
import toast from "react-hot-toast";
import { CircleCheck } from "lucide-react";

import { closeResumption, reopenResumption, rescheduleResumption, restartCadence, useDueResumptions, type DueResumption } from "./actions/resumptions";
import { useCadence } from "@/frontend/(user-protected)/cadencia/actions/cadence";
import { closeMessage, resumptionStats, restartMessage } from "./_utils/resumptions";
import { ddmm } from "@/lib/date-only";

import { EmptyState, ErrorState, LoadingState, Stat, toastUndo } from "@/components/app/ui";
import { PageHeader } from "@/components/app/shell/PageHeader";
import { ContactDrawer } from "@/frontend/(user-protected)/contatos/_components";
import { RescheduleDialog, ResumptionCard } from "./_components";

const report = (e: unknown) => toast.error(e instanceof Error ? e.message : "Não foi possível salvar.");

// Retomadas (B4b, own page per the 2026-11-30 decision): contacts who asked to be contacted again,
// due today or late. Restart the cadence (next round), move the date or close the approach.
export default function RetomadasPage() {
  const list = useDueResumptions();
  const cadence = useCadence();
  const [busy, setBusy] = useState<Set<string>>(new Set());
  const [moving, setMoving] = useState<DueResumption | null>(null);
  const [drawer, setDrawer] = useState<string | null>(null);
  const items = list.data?.items ?? [];
  const stats = resumptionStats(items);
  const firstStep = cadence.data?.steps.filter((s) => s.active).sort((a, b) => a.step - b.step)[0]?.label ?? null;
  const today = list.data?.today ?? "";

  const run = async (r: DueResumption, fn: () => Promise<void>) => {
    setBusy((s) => new Set(s).add(r.id));
    try { await fn(); } catch (e) { report(e); } finally { setBusy((s) => { const n = new Set(s); n.delete(r.id); return n; }); }
  };
  const onRestart = (r: DueResumption) => run(r, async () => {
    const res = await restartCadence(r.id);
    await list.mutate();
    toast.success(restartMessage(r.contact.name, res.round ?? r.round + 1, firstStep));
  });
  const onClose = (r: DueResumption) => run(r, async () => {
    await closeResumption(r.id);
    await list.mutate();
    toastUndo(closeMessage(r.contact.name), async () => {
      try { await reopenResumption(r.id); await list.mutate(); toast.success("Encerramento desfeito."); } catch (e) { report(e); }
    });
  });
  const onReschedule = async (date: string) => {
    const r = moving!;
    try { await rescheduleResumption(r.id, date); await list.mutate(); toast.success(`Retomada movida para ${ddmm(date)}.`); } catch (e) { report(e); throw e; }
  };

  return (
    <>
      <PageHeader sub="Contatos que pediram para ser procurados de novo. Aparecem aqui no dia marcado."
        stats={list.data ? <><Stat emphasis="lead" value={stats.total} label="para retomar" /><Stat emphasis="alert" value={stats.late} label="atrasadas" /></> : undefined} />
      {list.error ? <ErrorState onRetry={() => list.mutate()} />
        : !list.data ? <LoadingState rows={3} />
        : items.length === 0 ? <EmptyState icon={CircleCheck} celebrate title="Nenhuma retomada para hoje" text="Quando você agenda “Retomar depois” em Envios de hoje, o contato volta aqui na data marcada." />
        : (
          <section className="panel flex flex-col gap-3.5">
            {items.map((r) => (
              <ResumptionCard key={r.id} r={r} busy={busy.has(r.id)} onRestart={() => onRestart(r)} onReschedule={() => setMoving(r)} onClose={() => onClose(r)} onOpen={() => setDrawer(r.approachId)} />
            ))}
          </section>
        )}
      <RescheduleDialog key={moving?.id ?? "none"} target={moving && { name: moving.contact.name }} today={today} onOpenChange={(o) => !o && setMoving(null)} onSave={onReschedule} />
      <ContactDrawer approachId={drawer} onClose={() => setDrawer(null)} onSaved={() => list.mutate()} />
    </>
  );
}
