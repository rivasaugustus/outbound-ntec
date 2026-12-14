'use client';

import type { AtSource } from "@/generated/prisma/enums";
import type { Candidate, QueueItem } from "../actions/reconciliation";
import { levelTone, sentAs } from "../_utils/reconciliation";
import { dayOf, meetingOf } from "@/frontend/(user-protected)/ats/_utils/ats";

import { Link2, Mail, Search, UserPlus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { ApproachStatusBadge, Badge, Select } from "@/components/app/ui";

export type ReconcileHandlers = {
  onLink: (at: QueueItem, c: Candidate) => void;
  onSearch: (at: QueueItem) => void;
  onSetHunter: (at: QueueItem, memberId: string) => void;
  onMarkExternal: (at: QueueItem, source: AtSource) => void;
};

/** One AT of the queue (prototype 5.9): what the card says, the hunter, similar approaches. */
export function ReconcileCard({ at, hunters, busy, handlers }: {
  at: QueueItem; hunters: { id: string; name: string }[]; busy: boolean; handlers: ReconcileHandlers;
}) {
  const title = sentAs(at);
  return (
    <section className="panel flex flex-col gap-3" aria-label={`Conciliar ${title}`}>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="text-[17px] font-semibold text-heading">{title}</h2>
            <Badge tone="outline">via Pipedrive · {dayOf(at.bookedAt)}</Badge>
          </div>
          <p className="mt-0.5 text-[13px] text-muted-foreground">
            Reunião {meetingOf(at.scheduledCurrent)}{at.pipedriveDealId ? ` · card #${at.pipedriveDealId}` : ""} · Hunter:{" "}
            {at.hunter ? <b className="text-heading">{at.hunter.displayName}</b>
              : <span className="text-warn-text">não identificado no card{at.hunterRaw ? ` (@${at.hunterRaw})` : ""}</span>}
          </p>
        </div>
        {/* stays visible while the AT is in the queue, so a wrong pick can be changed */}
        <label className="flex items-center gap-2 text-[13px]">
          {at.hunter ? "Trocar hunter" : "Definir hunter"}
          <Select className="h-8 w-48" value={at.hunter?.id ?? ""} disabled={busy} aria-label={`Definir hunter de ${title}`}
            onChange={(e) => e.target.value && e.target.value !== at.hunter?.id && handlers.onSetHunter(at, e.target.value)}>
            {!at.hunter && <option value="">Escolha</option>}
            {at.hunter && !hunters.some((h) => h.id === at.hunter!.id) && <option value={at.hunter.id}>{at.hunter.displayName}</option>}
            {hunters.map((h) => <option key={h.id} value={h.id}>{h.name}</option>)}
          </Select>
        </label>
      </div>
      <div className="flex flex-col gap-2">
        <span className="text-xs font-semibold tracking-wide text-muted-foreground uppercase">Abordagens parecidas</span>
        {at.suggestions.length === 0 && (
          <p className="text-[13px] text-muted-foreground">Nenhuma abordagem com nome parecido{at.hunter ? " deste hunter" : ""}. Use “Escolher outra abordagem”.</p>
        )}
        {at.suggestions.map((s, i) => (
          <div key={s.approachId} className="grid grid-cols-[minmax(0,1fr)_auto_auto] items-center gap-4 rounded-card bg-raised px-3.5 py-2.5">
            <div className="min-w-0">
              <b className="text-heading">{s.contactName}</b> <span className="text-muted-foreground">· {s.companyName ?? "sem empresa"}</span>
              <div className="mt-0.5 flex items-center gap-2 text-xs text-muted-foreground">{s.hunter} <ApproachStatusBadge status={s.status} /></div>
            </div>
            <Badge tone={levelTone(s.level)}>Semelhança {s.level}</Badge>
            <Button size="sm" variant={i === 0 ? "default" : "secondary"} disabled={busy} onClick={() => handlers.onLink(at, s)} aria-label={`Vincular a ${s.contactName}`}>
              <Link2 aria-hidden />Vincular a esta abordagem
            </Button>
          </div>
        ))}
        <div><Button variant="ghost" size="sm" disabled={busy} onClick={() => handlers.onSearch(at)}><Search aria-hidden />Escolher outra abordagem</Button></div>
      </div>
      {/* B16a: booked outside the cadence, so there is no approach to link */}
      <div className="flex flex-wrap items-center gap-2 border-t border-line pt-3 text-[13px]">
        <span className="text-muted-foreground">Não veio da cadência?</span>
        <Button variant="secondary" size="sm" disabled={busy || !at.hunter} onClick={() => handlers.onMarkExternal(at, "REFERRAL")} aria-label={`Marcar AT de ${title} como indicação`}>
          <UserPlus aria-hidden />Indicação
        </Button>
        <Button variant="secondary" size="sm" disabled={busy || !at.hunter} onClick={() => handlers.onMarkExternal(at, "EMAIL")} aria-label={`Marcar AT de ${title} como marcada por e-mail`}>
          <Mail aria-hidden />Marcada por e-mail
        </Button>
        {!at.hunter && <span className="text-xs text-warn-text">Defina o hunter antes: a AT conta para ele.</span>}
      </div>
    </section>
  );
}
