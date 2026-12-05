'use client';

import { CircleAlert, Contact, Pencil, Plus, Square, Trash2 } from "lucide-react";
import type { Conversation } from "../actions/conversations";
import { dueLabel, repliedLabel } from "../_utils/conversations";

import { Button } from "@/components/ui/button";
import { Badge, Card, PersonaBadge } from "@/components/app/ui";

export type ConversationHandlers = {
  onDone: (c: Conversation) => void; onNew: (c: Conversation) => void; onEdit: (c: Conversation) => void;
  onDelete: (c: Conversation) => void; onClose: (c: Conversation) => void; onOpen: (c: Conversation) => void;
};

/**
 * An open conversation (prototype `convRow`): the reply and the next open follow-up. A ticked task
 * leaves the card (the next one shows). "Registrar AT" comes with A4.
 */
export function ConversationCard({ c, today, busy, handlers: h }: { c: Conversation; today: string; busy: boolean; handlers: ConversationHandlers }) {
  const f = c.nextFollowUp;
  const due = f && dueLabel(f.dueOn, today);
  const others = c.openFollowUps - 1;
  return (
    <article aria-label={c.contact.name}>
      <Card attention={!!f?.late} className="grid items-center gap-x-6 gap-y-3 md:grid-cols-[minmax(0,1fr)_auto]">
        <div className="flex min-w-0 flex-col gap-1">
          <div className="flex flex-wrap items-center gap-2">
            <h3 className="text-[15px] font-bold text-heading">{c.contact.name}</h3>
            {c.contact.persona && <PersonaBadge name={c.contact.persona.label} confirmed={c.contact.personaConfirmed} />}
            {c.round > 1 && <Badge tone="warn">Rodada {c.round}</Badge>}
          </div>
          <div className="text-[13px] text-muted-foreground">
            {c.contact.jobTitle.trim() || c.contact.headline || "sem cargo"} · {c.contact.company?.name ?? <span className="text-warn-text">sem empresa</span>}
            {c.response && <> · {repliedLabel(c.response.respondedOn, today)} {c.response.originStep ? `no ${c.response.via}` : "(antes do primeiro toque)"}</>}
          </div>
          {f && due ? (
            <div className="mt-1.5 flex flex-wrap items-center gap-2 text-[13px]">
              <Button variant="ghost" size="icon-sm" disabled={busy} onClick={() => h.onDone(c)} aria-label={`Marcar como feita: ${f.title}`} title="Marcar como feita"><Square /></Button>
              <span className="font-semibold text-heading">{f.title}</span>
              <Badge tone={due.tone}>{due.text}</Badge>
              {others > 0 && <span className="text-xs text-muted-foreground">+{others} {others === 1 ? "tarefa" : "tarefas"}</span>}
              <Button variant="ghost" size="icon-sm" disabled={busy} onClick={() => h.onEdit(c)} aria-label={`Editar tarefa: ${f.title}`} title="Editar"><Pencil /></Button>
              <Button variant="ghost" size="icon-sm" disabled={busy} onClick={() => h.onDelete(c)} aria-label={`Apagar tarefa: ${f.title}`} title="Apagar"><Trash2 /></Button>
            </div>
          ) : (
            <div className="mt-1.5 flex items-center gap-1.5 text-[13px] text-warn-text"><CircleAlert className="size-4" aria-hidden />Sem próximo follow-up</div>
          )}
        </div>
        <div className="flex flex-wrap gap-1 md:justify-end">
          <Button variant="ghost" size="sm" disabled={busy} onClick={() => h.onNew(c)}><Plus />Tarefa de follow-up</Button>
          <Button variant="ghost" size="sm" onClick={() => h.onOpen(c)}><Contact />Ver ficha</Button>
          <Button variant="danger-ghost" size="sm" disabled={busy} onClick={() => h.onClose(c)}>Encerrar</Button>
        </div>
      </Card>
    </article>
  );
}
