'use client';

import { useState } from "react";
import toast from "react-hot-toast";

import { linkAt, refreshQueue, setAtHunter, useReconciliation, type Candidate, type QueueItem } from "./actions/reconciliation";
import { confirmText, hunterOptions, sentAs } from "./_utils/reconciliation";
import { usePeople } from "@/frontend/(user-protected)/pessoas/actions/people";

import { CircleCheck } from "lucide-react";
import { ConfirmDialog, EmptyState, ErrorState, LoadingState, Stat } from "@/components/app/ui";
import { PageHeader } from "@/components/app/shell/PageHeader";
import { useApp } from "@/components/app/shell/AppContext";
import { PipedriveAtsPanel, ReconcileCard, SearchApproachDialog, type ReconcileHandlers } from "./_components";

const report = (e: unknown) => toast.error(e instanceof Error ? e.message : "Não foi possível salvar.");

// Conciliação de ATs (B5b, prototype 5.9, leadership): ATs from the skill that no approach matched.
// Linking asks for confirmation instead of an undo toast: there is no unlink yet (it would have to
// remove the reply and the AT_BOOKED status the link created).
export default function ConciliacaoPage() {
  const { period } = useApp();
  const queue = useReconciliation();
  const people = usePeople(period.cycle?.id ?? null);
  const hunters = hunterOptions(people.data?.members ?? []);
  const [busy, setBusy] = useState<string | null>(null);
  const [confirm, setConfirm] = useState<{ at: QueueItem; c: Candidate } | null>(null);
  const [searching, setSearching] = useState<QueueItem | null>(null);
  const items = queue.data?.items ?? [];

  const handlers: ReconcileHandlers = {
    onLink: (at, c) => setConfirm({ at, c }),
    onSearch: (at) => setSearching(at),
    onSetHunter: async (at, memberId) => {
      setBusy(at.id);
      try {
        await setAtHunter(at.id, memberId);
        await refreshQueue();
        toast.success(`Hunter definido para a AT de ${at.prospectNameRaw}. As sugestões agora são das abordagens dele.`);
      } catch (e) { report(e); } finally { setBusy(null); }
    },
  };

  const doLink = async () => {
    const { at, c } = confirm!;
    setBusy(at.id);
    try {
      await linkAt(at.id, c.approachId);
      await refreshQueue();
      toast.success(`AT de ${sentAs(at)} vinculada a ${c.contactName}.`);
    } catch (e) { report(e); throw e; } finally { setBusy(null); } // the confirm stays open on failure
  };

  return (
    <>
      <PageHeader sub="ATs que chegaram pela skill ou pelo Pipedrive e que o sistema não ligou sozinho a uma abordagem."
        stats={queue.data ? <Stat emphasis={queue.data.total ? "alert" : "none"} value={queue.data.total} label="na fila" /> : undefined} />
      {queue.error ? <ErrorState onRetry={() => queue.mutate()} />
        : !queue.data ? <LoadingState rows={3} />
        : items.length === 0 ? <EmptyState icon={CircleCheck} celebrate title="Nenhuma AT para conciliar" text="Todas as ATs recebidas estão ligadas a uma abordagem." />
        : <div className="flex flex-col gap-3.5">{items.map((at) => <ReconcileCard key={at.id} at={at} hunters={hunters} busy={busy === at.id} handlers={handlers} />)}</div>}
      <div className="mt-[18px]"><PipedriveAtsPanel /></div>
      <ConfirmDialog open={!!confirm} onOpenChange={(o) => !o && setConfirm(null)} danger={false} title="Vincular a AT a esta abordagem?"
        text={confirm ? confirmText(confirm.at, confirm.c) : ""} confirmLabel="Vincular" onConfirm={doLink} />
      {searching && (
        <SearchApproachDialog open initial={searching.prospectNameRaw.split(" ")[0] ?? ""} onOpenChange={(o) => !o && setSearching(null)}
          onPick={(c) => { const at = searching; setSearching(null); setConfirm({ at, c }); }} />
      )}
    </>
  );
}
