'use client';

import { useState } from "react";
import Link from "next/link";
import toast from "react-hot-toast";

import {
  closeConversation, createFollowUp, deleteFollowUp, reopenConversation, updateFollowUp, useConversations, type Conversation,
} from "./actions/conversations";
import { closedMessage, createdMessage, inView, viewCounts, type ConversationView } from "./_utils/conversations";

import { CircleCheck, MessagesSquare } from "lucide-react";
import { Button } from "@/components/ui/button";
import { EmptyState, ErrorState, LoadingState, Segmented, Stat, toastUndo } from "@/components/app/ui";
import { PageHeader } from "@/components/app/shell/PageHeader";
import { ContactDrawer } from "@/frontend/(user-protected)/contatos/_components";
import { ConversationBoard, ConversationCard, FollowUpDialog, type ConversationHandlers } from "./_components";

const report = (e: unknown) => toast.error(e instanceof Error ? e.message : "Não foi possível salvar.");
type Editing = { c: Conversation; edit: boolean };

// Conversas (B4c): who replied positively and has no AT yet. Follow-up tasks until the AT (from the
// card in Pipedrive, imported every 15 min) or "Encerrar"; the Quadro shows the recent ATs in "AT marcada" (B5c). Every action has an undo toast; "today" comes from the server.
export default function ConversasPage() {
  const list = useConversations();
  const [view, setView] = useState<ConversationView>("todas");
  const [layout, setLayout] = useState<"lista" | "quadro">("lista");
  const [busy, setBusy] = useState<Set<string>>(new Set());
  const [editing, setEditing] = useState<Editing | null>(null);
  const [drawer, setDrawer] = useState<string | null>(null);
  const today = list.data?.today ?? "";
  const items = list.data?.items ?? [];
  const counts = viewCounts(items, today);
  const shown = inView(items, view, today);

  const run = async (c: Conversation, fn: () => Promise<void>) => {
    setBusy((s) => new Set(s).add(c.approachId));
    try { await fn(); } catch (e) { report(e); } finally { setBusy((s) => { const n = new Set(s); n.delete(c.approachId); return n; }); }
  };
  const undo = (fn: () => Promise<unknown>, done: string) => async () => {
    try { await fn(); await list.mutate(); toast.success(done); } catch (e) { report(e); }
  };

  const handlers: ConversationHandlers = {
    onDone: (c) => run(c, async () => {
      const f = c.nextFollowUp!;
      await updateFollowUp(f.id, { done: true });
      await list.mutate();
      toastUndo("Follow-up marcado como feito.", undo(() => updateFollowUp(f.id, { done: false }), "Follow-up reaberto."));
    }),
    onDelete: (c) => run(c, async () => {
      const f = c.nextFollowUp!;
      await deleteFollowUp(f.id);
      await list.mutate();
      toastUndo("Tarefa apagada.", undo(() => createFollowUp({ approachId: c.approachId, title: f.title, dueOn: f.dueOn }), "Tarefa restaurada."));
    }),
    onClose: (c) => run(c, async () => {
      await closeConversation(c.approachId);
      await list.mutate();
      toastUndo(closedMessage(c.contact.name), undo(() => reopenConversation(c.approachId), "Conversa reaberta."));
    }),
    onNew: (c) => setEditing({ c, edit: false }),
    onEdit: (c) => setEditing({ c, edit: true }),
    onOpen: (c) => setDrawer(c.approachId),
  };

  const onSave = async (title: string, dueOn: string) => {
    const { c, edit } = editing!;
    try {
      if (edit) { await updateFollowUp(c.nextFollowUp!.id, { title, dueOn }); toast.success("Tarefa atualizada."); }
      else { await createFollowUp({ approachId: c.approachId, title, dueOn }); toast.success(createdMessage(dueOn, today)); }
      await list.mutate();
    } catch (e) { report(e); throw e; }
  };

  return (
    <>
      <PageHeader sub="Quem respondeu positivo e ainda não marcou AT. O objetivo aqui é chegar na AT."
        stats={list.data ? <><Stat emphasis="lead" value={items.length} label="conversas abertas" /><Stat emphasis="alert" value={list.data.lateFollowUps} label="follow-ups atrasados" /></> : undefined} />
      {list.error ? <ErrorState onRetry={() => list.mutate()} />
        : !list.data ? <LoadingState rows={3} />
        : items.length === 0 ? (
          <EmptyState icon={MessagesSquare} title="Nenhuma conversa aberta" text="Quando alguém responder positivo, registre a resposta na fila e a conversa aparece aqui."
            action={<Button variant="secondary" asChild><Link href="/envios">Ir para Envios de hoje</Link></Button>} />
        ) : (
          <div className="flex flex-col gap-3.5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              {layout === "lista" ? (
                <Segmented label="Filtrar conversas" value={view} onChange={setView} options={[
                  { value: "hoje", label: `Follow-ups de hoje · ${counts.hoje}` }, { value: "atrasados", label: `Atrasados · ${counts.atrasados}` }, { value: "todas", label: `Todas · ${counts.todas}` },
                ]} />
              ) : <span />}
              <Segmented label="Visualização" value={layout} onChange={setLayout} options={[{ value: "lista", label: "Lista" }, { value: "quadro", label: "Quadro" }]} />
            </div>
            {layout === "quadro" ? <ConversationBoard items={items} today={today} booked={list.data.booked ?? []} />
              : shown.length === 0 ? <EmptyState icon={CircleCheck} celebrate title="Nada por aqui" text="Nenhum follow-up nesta visão." />
              : (
                <section className="panel flex flex-col gap-3.5">
                  {shown.map((c) => <ConversationCard key={c.approachId} c={c} today={today} busy={busy.has(c.approachId)} handlers={handlers} />)}
                </section>
              )}
          </div>
        )}
      <FollowUpDialog key={editing ? `${editing.c.approachId}:${editing.edit}` : "none"} today={today} onOpenChange={(o) => !o && setEditing(null)} onSave={onSave}
        target={editing && { name: editing.c.contact.name, task: editing.edit && editing.c.nextFollowUp ? { title: editing.c.nextFollowUp.title, dueOn: editing.c.nextFollowUp.dueOn } : undefined }} />
      <ContactDrawer approachId={drawer} onClose={() => setDrawer(null)} onSaved={() => list.mutate()} />
    </>
  );
}
