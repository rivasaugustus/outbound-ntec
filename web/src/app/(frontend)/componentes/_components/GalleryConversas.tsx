'use client';

import { useState } from "react";
import toast from "react-hot-toast";
import { Panel } from "@/components/app/ui";
import { ConversationBoard, ConversationCard, FollowUpDialog, type ConversationHandlers, type FollowUpTarget } from "@/frontend/(user-protected)/conversas/_components";
import type { Conversation } from "@/frontend/(user-protected)/conversas/actions/conversations";
import { ReplyAction } from "@/frontend/(user-protected)/contatos/_components";
import type { ContactDetail } from "@/frontend/(user-protected)/contatos/actions/contacts";

// Conversas + "Registrar resposta" in the contact drawer (B4c) with sample data. Today = 27/11/2026.
const TODAY = "2026-11-27";
const conv = (id: string, name: string, o: Partial<Conversation> = {}, due?: { title: string; dueOn: string; late?: boolean }): Conversation => ({
  approachId: id, round: 1, response: { respondedOn: "2026-11-25", originStep: 2, via: "WhatsApp 1" }, openFollowUps: due ? 1 : 0,
  nextFollowUp: due ? { id: `f-${id}`, approachId: id, title: due.title, dueOn: due.dueOn, doneAt: null, createdAt: "2026-11-25T12:00:00.000Z", late: !!due.late } : null,
  contact: { id, name, jobTitle: "CEO", headline: "", phone: null, company: { id: "c", name: "Metalúrgica Paulista" }, persona: { id: "p", label: "Patrocinador Executivo" }, personaConfirmed: true },
  ...o,
});
const items: Conversation[] = [
  conv("paula", "Paula Andrade", { response: { respondedOn: TODAY, originStep: 0, via: "Antes do primeiro toque" } }),
  conv("juliana", "Juliana Prates", { openFollowUps: 3 }, { title: "Confirmar se o diretor participa", dueOn: "2026-11-25", late: true }),
  conv("marcos", "Marcos Vieira", {}, { title: "Ligar para alinhar a pauta", dueOn: TODAY }),
  conv("lucas", "Caio Brandão", { round: 2 }, { title: "Mandar horários para AT", dueOn: "2026-11-28" }),
];
const replyDetail = {
  id: "a-reply", status: "IN_CADENCE", currentRound: 1, today: TODAY, canReply: true,
  contact: { name: "Helena Castro", jobTitle: "Diretora de Operações" },
  history: { closeReason: null, cycle: { code: "26.2" }, responses: [], resumptions: [], followUps: [], touches: [
    { step: 1, round: 1, channel: "LINKEDIN", plannedOn: "2026-11-19T00:00:00.000Z", sentOn: "2026-11-19T00:00:00.000Z", isLate: false, skipped: false, template: null },
    { step: 2, round: 1, channel: "WHATSAPP", plannedOn: "2026-11-20T00:00:00.000Z", sentOn: "2026-11-21T00:00:00.000Z", isLate: true, skipped: false, template: null },
  ] },
} as unknown as ContactDetail;

export function GalleryConversas() {
  const [dialog, setDialog] = useState<FollowUpTarget | null>(null);
  const say = (m: string) => () => toast(m);
  const handlers: ConversationHandlers = {
    onDone: (c) => toast(`Feita: ${c.nextFollowUp?.title}`), onDelete: (c) => toast(`Apagar: ${c.nextFollowUp?.title}`), onClose: say("Encerrar"), onOpen: say("Ficha"),
    onNew: (c) => setDialog({ name: c.contact.name }),
    onEdit: (c) => setDialog({ name: c.contact.name, task: c.nextFollowUp ? { title: c.nextFollowUp.title, dueOn: c.nextFollowUp.dueOn } : undefined }),
  };
  return (
    <Panel title="Conversas" description="Conversas abertas com o próximo follow-up, o Quadro (Respondeu / Follow-up / AT marcada) e “Registrar resposta” na ficha do contato.">
      <div className="flex flex-col gap-3.5">
        {items.map((c) => <ConversationCard key={c.approachId} c={c} today={TODAY} busy={false} handlers={handlers} />)}
        <ConversationBoard items={items} today={TODAY} booked={[{ approachId: "b1", name: "Otávio Rangel", company: "Rangel Transportes", at: { id: "at1", status: "SCHEDULED", scheduledCurrent: "2026-12-01T13:00:00.000Z" } }]} />
        <section className="panel" aria-label="Ficha: Registrar resposta"><ReplyAction detail={replyDetail} steps={[{ step: 1, label: "LinkedIn 1" }, { step: 2, label: "WhatsApp 1" }]} onChanged={say("Atualizar")} /></section>
      </div>
      <FollowUpDialog key={dialog ? `${dialog.name}:${!!dialog.task}` : "none"} target={dialog} today={TODAY} onOpenChange={(o) => !o && setDialog(null)}
        onSave={async (title, dueOn) => { toast(`${title} · ${dueOn}`); }} />
    </Panel>
  );
}
