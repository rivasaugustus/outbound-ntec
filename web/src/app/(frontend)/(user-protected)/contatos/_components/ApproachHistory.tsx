import { ddmm, ddmmAt } from "@/lib/date-only";
import type { TimelineEvent, TimelineKind } from "../_utils/contacts";
import type { OtherApproach } from "../actions/contacts";

import { CalendarClock, Link2, Reply, Send, SkipForward, SquareCheck, SquareDashed, ThumbsDown, type LucideIcon } from "lucide-react";
import { ApproachStatusBadge, Timeline, type TimelineItem } from "@/components/app/ui";

const KIND: Record<TimelineKind, { icon: LucideIcon; tone: TimelineItem["tone"] }> = {
  connect: { icon: Link2, tone: "li" },
  sent: { icon: Send, tone: "li" },
  skip: { icon: SkipForward, tone: "neutral" },
  resume: { icon: CalendarClock, tone: "warn" },
  positive: { icon: Reply, tone: "ok" },
  negative: { icon: ThumbsDown, tone: "danger" },
  "followup-done": { icon: SquareCheck, tone: "neutral" },
  followup: { icon: SquareDashed, tone: "neutral" },
};

/** "Linha do tempo da abordagem". */
export function ApproachTimeline({ events, hunter, cycle }: { events: TimelineEvent[]; hunter: string; cycle: string }) {
  return (
    <section className="flex flex-col gap-2">
      <div className="flex items-baseline justify-between gap-3">
        <h3>Linha do tempo da abordagem</h3>
        <span className="text-[13px] text-muted-foreground">Hunter: {hunter} · ciclo {cycle}</span>
      </div>
      {events.length
        ? <Timeline items={events.map((e) => ({ ...KIND[e.kind], ...(e.channel === "WHATSAPP" && { tone: "wa" as const }), title: e.title, note: e.note, date: ddmm(e.ymd) }))} />
        : <p className="text-[13px] text-muted-foreground">Nada aconteceu ainda nesta abordagem.</p>}
    </section>
  );
}

/** "Outras abordagens desta pessoa" (other cycles or hunters). */
export function OtherApproaches({ items }: { items: OtherApproach[] }) {
  if (!items.length) return null;
  return (
    <section className="flex flex-col gap-2">
      <h3>Outras abordagens desta pessoa</h3>
      {items.map((a) => (
        <div key={a.id} className="flex items-center justify-between gap-3 rounded-card bg-well px-3.5 py-2.5 text-[13px]">
          <div>
            <b className="text-heading">Ciclo {a.cycle.code} · {a.member.displayName}</b>
            <div className="text-muted-foreground">
              {a._count.touches} {a._count.touches === 1 ? "toque" : "toques"} · importado em {ddmmAt(a.importedAt)}{a.closedAt ? ` · fechado em ${ddmmAt(a.closedAt)}` : ""}
            </div>
          </div>
          <ApproachStatusBadge status={a.status} />
        </div>
      ))}
    </section>
  );
}
