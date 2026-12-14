'use client';

import { Check, Clock, Copy, Ellipsis, Eye, EyeOff, MessageCircle, Pencil, Phone, Reply, RotateCcw, TriangleAlert } from "lucide-react";
import type { Values } from "@/lib/outbound/message";
import type { QueueItem } from "../actions/envios";
import { itemFlags, manualKey, missingLabel, trackStates, type Composed } from "../_utils/envios";
import { ddmm } from "@/lib/date-only";

import { Button } from "@/components/ui/button";
import { Badge, CadenceTrack, Card, ChannelBadge, FlagBadge, PersonaBadge } from "@/components/app/ui";
import { MessageBox } from "./MessageBox";

type Props = {
  item: QueueItem; composed: Composed; manual: Values; open: boolean; busy: boolean;
  /** Just marked: the button shows "Enviado" and the card takes no clicks until it leaves (a quick second click can't hit the next lead). */
  sent?: boolean;
  /** wa.me link (WhatsApp step with a valid phone), else null. */
  whatsapp: string | null;
  onManual: (variable: string, value: string) => void; onSuggest: () => string | null; suggestIssue: string | null; onToggle: () => void; onCopy: () => void;
  onSent: () => void; onReplied: () => void; onMore: () => void; onFix: () => void;
};

/** One contact due today (prototype `.qcard`). Copy needs every variable; "Marcar como enviado" doesn't. */
export function QueueCard({ item, composed, manual, open, busy, sent = false, whatsapp, onManual, onSuggest, suggestIssue, onToggle, onCopy, onSent, onReplied, onMore, onFix }: Props) {
  const c = item.contact;
  const ready = !!composed?.ready;
  const isWa = item.channel === "WHATSAPP";
  const isCall = item.channel === "CALL";
  const tel = c.phone?.replace(/[^\d+]/g, "") || null;
  const fixData = !!composed && composed.data.length > 0;
  const firstLine = composed?.text.replace(/\s*\n\s*/g, " ");
  return (
    <article aria-label={c.name} inert={sent} className={sent ? "opacity-60 transition-opacity duration-300" : undefined}>
     <Card attention={item.late} className="grid gap-x-6 gap-y-3 md:grid-cols-[minmax(0,1fr)_auto]">
      <div className="flex min-w-0 flex-col gap-1.5">
        <div className="flex flex-wrap items-center gap-2">
          <h3 className="text-[15px] font-bold text-heading">{c.name}</h3>
          {item.late && <Badge tone="danger"><Clock />Atrasado · previsto {ddmm(item.plannedOn)}</Badge>}
          {item.round > 1 && <Badge tone="warn"><RotateCcw />Rodada {item.round}</Badge>}
          {itemFlags(c).map((f) => <FlagBadge key={f}>{f}</FlagBadge>)}
        </div>
        <div className="text-[13px] text-muted-foreground">
          {c.jobTitle.trim() || <span className="text-subtle">{c.headline || "sem cargo"}</span>} · {c.company ? c.company.name : <span className="text-warn-text">sem empresa</span>}
        </div>
        <div className="flex flex-wrap items-center gap-2 text-[12.5px] text-muted-foreground">
          <ChannelBadge channel={item.channel} label={item.label} />
          {c.company && <span>{c.company.sector}{c.company.subsector ? ` › ${c.company.subsector}` : ""}</span>}
          {item.message && <span className="font-mono text-[12px]" title={`Modelo ${item.message.code} v${item.message.version}`}>{item.message.code}</span>}
          {c.persona && <PersonaBadge name={c.persona.label} confirmed={c.personaConfirmed} />}
          <span className="whitespace-nowrap">previsto {ddmm(item.plannedOn)}</span>
          <CadenceTrack steps={trackStates(item.track)} round={item.round} />
        </div>
      </div>

      <div className="flex flex-col items-start gap-2 md:items-end">
        <div className="flex flex-wrap gap-2">
          {isWa && (whatsapp && ready
            ? <Button variant="wa" asChild><a href={whatsapp} target="_blank" rel="noopener noreferrer"><MessageCircle />Abrir WhatsApp</a></Button>
            : <Button variant="wa" disabled title={whatsapp ? "Complete a mensagem antes" : "Sem telefone válido"}><MessageCircle />Abrir WhatsApp</Button>)}
          {isCall && (tel
            ? <Button variant="secondary" asChild><a href={`tel:${tel}`}><Phone />Ligar {c.phone}</a></Button>
            : <Button variant="secondary" disabled title="Sem telefone"><Phone />Ligar</Button>)}
          <Button variant="secondary" size={isWa ? "icon" : "default"} disabled={!ready} onClick={onCopy} aria-label="Copiar mensagem" title={ready ? "Copiar mensagem" : "Complete a mensagem antes de copiar"}>
            <Copy />{!isWa && "Copiar mensagem"}
          </Button>
          {sent
            ? <Button variant="done" disabled className="disabled:opacity-100"><Check />Enviado</Button>
            : <Button disabled={busy} onClick={onSent}><Check />{isCall ? "Marcar ligação feita" : "Marcar como enviado"}</Button>}
        </div>
        <div className="flex gap-1">
          {composed && <Button variant="ghost" size="sm" aria-expanded={open} onClick={onToggle}>{open ? <EyeOff /> : <Eye />}{open ? "Esconder" : "Ver mensagem"}</Button>}
          <Button variant="ghost" size="sm" onClick={onFix} title="Editar os dados do contato"><Pencil />Editar</Button>
          <Button variant="ghost" size="sm" onClick={onReplied}><Reply />Respondeu</Button>
          <Button variant="ghost" size="icon-sm" aria-label={`Mais ações para ${c.name}`} onClick={onMore}><Ellipsis /></Button>
        </div>
      </div>

      <div className="flex flex-col gap-2.5 md:col-span-2">
        {!composed && <Note>Sem modelo de mensagem para {item.label}. Peça ao LO para cadastrar em Cadência e mensagens.</Note>}
        {fixData && (
          <Note action={<Button variant="secondary" size="sm" onClick={onFix}><Pencil />Completar dados</Button>}>
            A mensagem usa {missingLabel(composed!.data)}. Complete antes de copiar.
          </Note>
        )}
        {composed && (open || composed.manualMissing.length > 0) && (
          <MessageBox id={manualKey(item)} composed={composed} manual={manual} onManual={onManual} onSuggest={onSuggest} suggestIssue={suggestIssue} showPreview={open} />
        )}
        {composed && !open && !fixData && composed.manualMissing.length === 0 && (
          <p className="truncate text-[13px] text-subtle">“{firstLine}”</p>
        )}
      </div>
     </Card>
    </article>
  );
}

function Note({ children, action }: { children: React.ReactNode; action?: React.ReactNode }) {
  return (
    <div role="note" className="flex flex-wrap items-center gap-2.5 rounded-control bg-warn-soft px-3 py-2 text-[13px] text-warn-text">
      <TriangleAlert className="size-4 shrink-0" aria-hidden /><span className="grow">{children}</span>{action}
    </div>
  );
}
