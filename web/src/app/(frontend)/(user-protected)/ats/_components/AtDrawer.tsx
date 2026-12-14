'use client';

import Link from "next/link";
import type { AtDetail } from "../actions/ats";
import { atTypeLabel, cnOf, dayOf, eventRow, hunterOf, meetingOf, prospectOf, SOURCE_LABEL, wasLabel, type EventKind } from "../_utils/ats";

import { CalendarCheck, CalendarClock, CircleCheck, CircleX, GitMerge, Kanban, Lock, RotateCcw, UserX, type LucideIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { AtStatusBadge, Badge, Banner, Drawer, ErrorState, LoadingState, Timeline } from "@/components/app/ui";

const ICON: Record<EventKind, LucideIcon> = { booked: CalendarCheck, moved: CalendarClock, done: CircleCheck, noShow: UserX, canceled: CircleX, reopened: RotateCcw, stage: Kanban };

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return <div><div className="text-xs text-muted-foreground">{label}</div><div className="text-[13.5px] text-heading">{children}</div></div>;
}

/**
 * AT detail (prototype 5.8): data, the Pipedrive lock and the event log. The status of an AT with a
 * card comes from Pipedrive (A4b); ATs come only from the Pipedrive cards (no in-app actions here).
 */
export function AtDrawer({ at, error, onRetry, onClose, leader }: {
  at: AtDetail | undefined; error?: unknown; onRetry: () => void; onClose: () => void; leader: boolean;
}) {
  const p = at && prospectOf(at);
  const was = at && wasLabel(at);
  return (
    <Drawer open onOpenChange={(o) => !o && onClose()} title={p?.name ?? "AT"} description={at && p ? `${p.company} · ${atTypeLabel(at.type)}` : undefined}>
      {error ? <ErrorState onRetry={onRetry} /> : !at ? <LoadingState rows={4} /> : (
        <>
          <div className="grid grid-cols-2 gap-x-4 gap-y-2.5">
            <Field label="Registrada em">{dayOf(at.bookedAt)}</Field>
            <Field label="Reunião">{meetingOf(at.scheduledCurrent)}{was && <Badge tone="warn" className="ml-1.5">{was}</Badge>}</Field>
            <Field label="Hunter">{hunterOf(at) ?? <span className="text-warn-text">não identificado</span>}</Field>
            <Field label="CN">{cnOf(at)}</Field>
            <Field label="Canal">{at.externalSource ? SOURCE_LABEL[at.externalSource] : at.channelRaw ?? "—"}</Field>
            <Field label="Status"><AtStatusBadge status={at.status} /></Field>
            <Field label="Etapa no Pipedrive">{at.stageName ?? "—"}</Field>
            <Field label="Card no Pipedrive">{at.pipedriveDealId ? `#${at.pipedriveDealId}` : "sem card"}</Field>
          </div>
          {at.inQueue && (
            <Banner icon={<GitMerge />} action={leader ? <Button variant="secondary" size="sm" asChild><Link href="/conciliacao">Conciliar</Link></Button> : undefined}>
              Esta AT veio do Pipedrive sem contato identificado e está na fila de conciliação.
            </Banner>
          )}
          {at.pipedriveDealId && (
            <Banner tone="info" icon={<Lock />}>
              Esta AT tem card no Pipedrive, então o status vem de lá. Atualize o card e a mudança aparece aqui na próxima sincronização.
            </Banner>
          )}
          <div className="flex flex-col gap-2">
            <h3 className="text-[15px] font-semibold text-heading">Histórico</h3>
            {at.events.length ? <Timeline items={at.events.map((e) => { const r = eventRow(e); return { icon: ICON[r.kind], tone: r.tone, title: r.title, note: r.note, date: r.date }; })} />
              : <p className="text-[13px] text-muted-foreground">Sem eventos.</p>}
          </div>
        </>
      )}
    </Drawer>
  );
}
