'use client';

import { useState } from "react";
import toast from "react-hot-toast";
import { createExperiment, deleteExperiment, updateExperiment, useCycle, useCyclePeople, useExperiments, type Experiment, type ExperimentInput, type Missing } from "./actions/testes-ab";
import { missingText, prospectors } from "./_utils/testes-ab";

import { FlaskConical, Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { ConfirmDialog, EmptyState, ErrorState, LoadingState } from "@/components/app/ui";
import { PageHeader } from "@/components/app/shell/PageHeader";
import { useApp } from "@/components/app/shell/AppContext";
import { ExperimentCard, ExperimentDialog } from "./_components";

const report = (e: unknown) => toast.error(e instanceof Error ? e.message : "Não foi possível salvar.");

// Testes A/B (B6e, prototype 5.14) for the header's cycle: leadership reads, the LO creates and edits.
export default function TestesAbPage() {
  const { period, me } = useApp();
  const cycleId = period.cycle?.id;
  const list = useExperiments(cycleId);
  const isLo = me.isAdmin || me.roles.includes("LO");
  const openCycle = period.cycle?.status !== "CLOSED"; // a closed cycle keeps its tests' weeks and hunters
  const cycle = useCycle(isLo ? cycleId ?? null : null);
  const people = useCyclePeople(isLo ? cycleId ?? null : null);
  const [dialog, setDialog] = useState<{ editing: Experiment | null } | null>(null);
  const [removing, setRemoving] = useState<Experiment | null>(null);
  const hunters = prospectors(people.data ?? []);
  const nameOf = (id: string) => hunters.find((h) => h.id === id)?.displayName ?? "?";
  const weeks = cycle.data?.weeks ?? [];

  const afterSave = async (missing: Missing, text: string) => {
    const m = missingText(missing, nameOf);
    toast.success(m ? `${text} ${m}` : text, { duration: m ? 8000 : 4000 });
    await list.mutate();
  };
  const save = async (b: ExperimentInput) => {
    try {
      const editing = dialog?.editing;
      const r = editing ? await updateExperiment(editing.id, b) : await createExperiment(b);
      await afterSave(r.missing, editing ? "Teste salvo." : "Teste criado.");
    } catch (e) { report(e); throw e; }
  };
  const actionsFor = (e: Experiment) => isLo ? {
    onEdit: openCycle ? () => setDialog({ editing: e }) : undefined,
    onDelete: () => setRemoving(e),
    onSave: async (patch: { status?: Experiment["status"]; conclusion?: string | null }) => {
      try { await updateExperiment(e.id, patch); toast.success("Teste salvo."); await list.mutate(); } catch (err) { report(err); throw err; }
    },
  } : undefined;

  return (
    <>
      <PageHeader
        title="Testes A/B"
        sub="Mesma cadência, mensagens diferentes. Decidem a taxa de resposta, as respostas positivas e as ATs."
        actions={isLo && cycleId && openCycle && <Button variant="light" onClick={() => setDialog({ editing: null })} disabled={!weeks.length}><Plus />Criar teste</Button>}
      />
      {list.error ? <ErrorState onRetry={() => list.mutate()} />
        : !list.data ? <LoadingState rows={4} />
        : !list.data.items.length ? <EmptyState icon={FlaskConical} title="Nenhum teste ainda" text={isLo ? "Crie um teste para comparar duas versões das mensagens." : "Quando o LO criar um teste, a comparação aparece aqui."} />
        : <div className="flex flex-col gap-3.5">{list.data.items.map((e) => <ExperimentCard key={`${e.id}-${e.conclusion ?? ""}`} e={e} actions={actionsFor(e)} />)}</div>}
      {dialog && <ExperimentDialog editing={dialog.editing} weeks={weeks} hunters={hunters} onClose={() => setDialog(null)} onSave={save} />}
      <ConfirmDialog open={!!removing} onOpenChange={(o) => !o && setRemoving(null)} title={`Excluir "${removing?.name ?? ""}"?`} confirmLabel="Excluir teste"
        text="Os hunters saem da variante. Um teste com mensagens próprias não pode ser excluído: encerre-o em vez disso."
        onConfirm={async () => {
          try { await deleteExperiment(removing!.id); toast.success("Teste excluído."); await list.mutate(); } catch (e) { report(e); throw e; }
        }} />
    </>
  );
}
