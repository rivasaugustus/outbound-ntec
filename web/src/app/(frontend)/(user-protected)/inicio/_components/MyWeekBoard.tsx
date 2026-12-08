import Link from "next/link";
import { whenOf } from "../_utils/inicio";
import type { QueueItem } from "../../envios/actions/envios";
import type { DueResumption } from "../../retomadas/actions/resumptions";
import type { BookedItem, Conversation } from "../../conversas/actions/conversations";

import { AtStatusBadge, Badge, Board, BoardCard, BoardColumn, ChannelBadge } from "@/components/app/ui";
import { ddmm } from "@/lib/date-only";

// "Minha semana": the hunter's to-dos as a board. A card leaves its column when the action is done on its screen.

const MAX = 4;
const meta = (a: string | null | undefined, b: string | null | undefined) => [a, b].filter(Boolean).join(" · ");

function QueueCard({ q }: { q: QueueItem }) {
  return (
    <Link href="/envios">
      <BoardCard attention={q.late} label={q.contact.name}>
        <div className="flex gap-1.5"><ChannelBadge channel={q.channel} label={q.label} />{q.round > 1 && <Badge tone="warn">Rodada {q.round}</Badge>}</div>
        <h3 className="text-[14px] font-semibold text-heading">{q.contact.name}</h3>
        <div className="truncate text-[12.5px] text-muted-foreground">{meta(q.contact.jobTitle || q.contact.headline, q.contact.company?.name) || "sem cargo"}</div>
        <span className={q.late ? "text-[12px] text-danger-text" : "text-[12px] text-muted-foreground"}>previsto {ddmm(q.plannedOn)}</span>
      </BoardCard>
    </Link>
  );
}

const More = ({ n, href }: { n: number; href: string }) => (n > 0 ? <Link href={href} className="px-2 py-1 text-center text-[12.5px] font-semibold text-ntec-text hover:underline">+{n} na fila</Link> : null);

export function MyWeekBoard({ late, today, resumptions, followUps, booked }: {
  late: QueueItem[]; today: QueueItem[]; resumptions: DueResumption[]; followUps: Conversation[]; booked: BookedItem[];
}) {
  return (
    <Board label="Minha semana">
      <BoardColumn label="Atrasados" count={late.length} attention={late.length > 0}>
        {late.length ? <>{late.slice(0, MAX).map((q) => <QueueCard key={`${q.approachId}:${q.step}`} q={q} />)}<More n={late.length - MAX} href="/envios" /></> : undefined}
      </BoardColumn>
      <BoardColumn label="Hoje" count={today.length}>
        {today.length ? <>{today.slice(0, MAX).map((q) => <QueueCard key={`${q.approachId}:${q.step}`} q={q} />)}<More n={today.length - MAX} href="/envios" /></> : undefined}
      </BoardColumn>
      <BoardColumn label="Retomadas" count={resumptions.length} attention={resumptions.some((r) => r.lateDays > 0)}>
        {resumptions.length ? <>{resumptions.slice(0, MAX).map((r) => (
          <Link key={r.id} href="/retomadas">
            <BoardCard attention={r.lateDays > 0} label={r.contact.name}>
              <Badge tone={r.lateDays ? "danger" : "warn"} className="self-start">{r.lateDays ? `atrasada ${r.lateDays} ${r.lateDays === 1 ? "dia" : "dias"}` : "Retomar hoje"}</Badge>
              <h3 className="text-[14px] font-semibold text-heading">{r.contact.name}</h3>
              <div className="truncate text-[12.5px] text-muted-foreground">{r.contact.company?.name ?? "sem empresa"}</div>
              {r.reason && <p className="text-[12.5px] text-fg">“{r.reason}”</p>}
            </BoardCard>
          </Link>
        ))}<More n={resumptions.length - MAX} href="/retomadas" /></> : undefined}
      </BoardColumn>
      <BoardColumn label="Follow-ups" count={followUps.length} attention={followUps.some((c) => c.nextFollowUp?.late)}>
        {followUps.length ? <>{followUps.slice(0, MAX).map((c) => (
          <Link key={c.approachId} href="/conversas">
            <BoardCard attention={!!c.nextFollowUp?.late} label={c.contact.name}>
              <h3 className="text-[14px] font-semibold text-heading">{c.contact.name}</h3>
              <div className="truncate text-[12.5px] text-muted-foreground">{meta(c.contact.jobTitle, c.contact.company?.name)}</div>
              <p className="text-[12.5px] text-fg">{c.nextFollowUp!.title}</p>
              <span className={c.nextFollowUp!.late ? "text-[12px] text-danger-text" : "text-[12px] text-muted-foreground"}>{ddmm(c.nextFollowUp!.dueOn)}</span>
            </BoardCard>
          </Link>
        ))}<More n={followUps.length - MAX} href="/conversas" /></> : undefined}
      </BoardColumn>
      <BoardColumn label="ATs marcadas" count={booked.length}>
        {booked.length ? booked.slice(0, MAX).map((b) => (
          <Link key={b.at.id} href="/ats">
            <BoardCard label={b.name}>
              <div className="flex items-center justify-between gap-2"><AtStatusBadge status={b.at.status} /><span className="text-[12px] text-muted-foreground">{whenOf(b.at.scheduledCurrent)}</span></div>
              <h3 className="text-[14px] font-semibold text-heading">{b.name}</h3>
              <div className="truncate text-[12.5px] text-muted-foreground">{b.company ?? "sem empresa"}</div>
            </BoardCard>
          </Link>
        )) : undefined}
      </BoardColumn>
    </Board>
  );
}
