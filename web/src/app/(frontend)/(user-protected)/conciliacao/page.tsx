'use client';

import { useState } from "react";
import toast from "react-hot-toast";

import { linkAt, markAtExternal, refreshQueue, setAtHunter, useReconciliation, type Candidate, type QueueItem } from "./actions/reconciliation";
import { confirmText, externalText, hunterOptions, sentAs } from "./_utils/reconciliation";
import type { AtSource } from "@/generated/prisma/enums";
import { usePeople } from "@/frontend/(user-protected)/pessoas/actions/people";

import { CircleCheck } from "lucide-react";
import { ConfirmDialog, EmptyState, ErrorState, LoadingState, Stat } from "@/components/app/ui";
import { PageHeader } from "@/components/app/shell/PageHeader";
import { useApp } from "@/components/app/shell/AppContext";
import { ReconcileCard, SearchApproachDialog, type ReconcileHandlers } from "./_components";

const report = (e: unknown) => toast.error(e instanceof Error ? e.message : "Não foi possível salvar.");

// Conciliação de ATs (B5b, prototype 5.9, leadership): ATs imported from the Pipedrive cards that no approach matched.
// Linking asks for confirmation instead of an undo toast: there is no unlink yet (it would have to
// remove the reply and the AT_BOOKED status the link created).
export default function ConciliacaoPage() {
  const { period } = useApp();
  const queue = useReconciliation();
  const people = usePeople(period.cycle?.id ?? null);
  const hunters = hunterOptions(people.data?.members ?? []);
  const [busy, setBusy] = useState<string | null>(null);
  const [confirm, setConfirm] = useState<{ at: QueueItem; c: Candidate } | null>(null);
  const [external, setExternal] = useState<{ at: QueueItem; source: AtSource } | null>(null);
  const [searching, setSearching] = useState<QueueItem | null>(null);
  const items = queue.data?.items ?? [];

  const handlers: ReconcileHandlers = {
    onLink: (at, c) => setConfirm({ at, c }),
    onSearch: (at) => setSearching(at),
    onMarkExternal: (at, source) => setExternal({ at, source }),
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

  const doExternal = async () => {
    const { at, source } = external!;
    setBusy(at.id);
    try {
      await markAtExternal(at.id, source);
      await refreshQueue();
      toast.success(`AT de ${sentAs(at)} registrada como ${source === "EMAIL" ? "marcada por e-mail" : "indicação"}. Ela saiu da fila e conta para ${at.hunter?.displayName ?? "o hunter"}.`);
    } catch (e) { report(e); throw e; } finally { setBusy(null); }
  };

  return (
    <>
      <PageHeader sub="ATs que vieram dos cards do Pipedrive (nome + empresa do título) e que o sistema não ligou sozinho a uma abordagem."
        stats={queue.data ? <Stat emphasis={queue.data.total ? "alert" : "none"} value={queue.data.total} label="na fila" /> : undefined} />
      {queue.error ? <ErrorState onRetry={() => queue.mutate()} />
        : !queue.data ? <LoadingState rows={3} />
        : items.length === 0 ? <EmptyState icon={CircleCheck} celebrate title="Nenhuma AT para conciliar" text="Todas as ATs recebidas estão ligadas a uma abordagem ou marcadas como indicação ou e-mail." />
        : <div className="flex flex-col gap-3.5">{items.map((at) => <ReconcileCard key={at.id} at={at} hunters={hunters} busy={busy === at.id} handlers={handlers} />)}</div>}
      <ConfirmDialog open={!!confirm} onOpenChange={(o) => !o && setConfirm(null)} danger={false} title="Vincular a AT a esta abordagem?"
        text={confirm ? confirmText(confirm.at, confirm.c) : ""} confirmLabel="Vincular" onConfirm={doLink} />
      <ConfirmDialog open={!!external} onOpenChange={(o) => !o && setExternal(null)} danger={false}
        title={external?.source === "EMAIL" ? "Marcar como AT marcada por e-mail?" : "Marcar como AT de indicação?"}
        text={external ? externalText(external.at, external.source) : ""} confirmLabel="Marcar" onConfirm={doExternal} />
      {searching && (
        <SearchApproachDialog open initial={searching.prospectNameRaw.split(" ")[0] ?? ""} onOpenChange={(o) => !o && setSearching(null)}
          onPick={(c) => { const at = searching; setSearching(null); setConfirm({ at, c }); }} />
      )}
    </>
  );
}
