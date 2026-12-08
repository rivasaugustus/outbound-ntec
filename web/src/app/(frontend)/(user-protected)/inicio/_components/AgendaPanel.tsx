import Link from "next/link";
import { agendaDays, timeOf } from "../_utils/inicio";
import { cnOf, hunterOf, prospectOf, wasLabel } from "../../ats/_utils/ats";
import type { AtItem } from "../../ats/actions/ats";

import { AtStatusBadge, Badge, Avatar, Panel, Segmented } from "@/components/app/ui";
import { cn } from "@/lib/utils";

// "Agenda de ATs" (CN): by meeting date, not booking date; this or next calendar week.

export type Which = "this" | "next";

function Item({ a, now }: { a: AtItem; now: string }) {
  const p = prospectOf(a), was = wasLabel(a), hunter = hunterOf(a);
  const attention = a.status === "NO_SHOW" || a.inQueue;
  const past = !attention && a.scheduledCurrent < now;
  return (
    <Link href="/ats" className={cn("grid grid-cols-[52px_minmax(0,1fr)_auto] items-center gap-3 rounded-[10px] px-2.5 py-2 hover:bg-chip", attention && "bg-[linear-gradient(90deg,var(--color-danger-soft),transparent_55%)] shadow-[inset_2px_0_0_var(--color-danger)]", past && "opacity-60")}>
      <span className="text-[13px] font-semibold text-heading tabular-nums">{timeOf(a.scheduledCurrent)}</span>
      <div className="min-w-0">
        <div className="flex items-center gap-2"><b className="truncate text-[14.5px] text-heading">{p.company}</b>{was && <Badge tone="warn">{was}</Badge>}</div>
        <div className="truncate text-[12.5px] text-muted-foreground">
          {p.name} · {a.type === "DIAGNOSTICO" ? "Diagnóstico" : "Aprofundamento"} · {a.pipedriveDealId === null ? <span className="text-warn-text">sem card no Pipedrive</span> : a.stageName ?? `card ${a.pipedriveDealId}`}
        </div>
      </div>
      <div className="flex items-center gap-2.5">
        <span className="flex -space-x-1.5" aria-label={`Hunter ${hunter ?? "sem hunter"}, CN ${cnOf(a)}`}>
          <Avatar memberId={a.hunter?.id} name={hunter ?? "?"} /><Avatar memberId={a.cn?.id} name={cnOf(a)} />
        </span>
        <AtStatusBadge status={a.status} />
      </div>
    </Link>
  );
}

export function AgendaPanel({ items, monday, today, now, which, onWhich }: { items: AtItem[]; monday: string; today: string; now: string; which: Which; onWhich: (w: Which) => void }) {
  const days = agendaDays(items, monday, today);
  return (
    <Panel
      title="Agenda de ATs" description="Data da reunião, não do registro. O status vem do Pipedrive quando há card."
      actions={<Segmented label="Semana da agenda" value={which} onChange={onWhich} options={[{ value: "this", label: "Esta semana" }, { value: "next", label: "Próxima" }]} />}
    >
      <div className="flex flex-col gap-3">
        {days.map((d) => (
          <div key={d.ymd} className="grid grid-cols-[56px_minmax(0,1fr)] gap-3">
            <div className={cn("flex flex-col items-center pt-1.5 text-muted-foreground", d.today && "text-ntec-text")}>
              <b className="text-[20px] leading-6 font-bold text-heading">{d.day}</b>
              <span className="text-[12px]">{d.dow}{d.today && " · hoje"}</span>
            </div>
            <div className="flex flex-col gap-1">
              {d.items.length ? d.items.map((i) => <Item key={items[i].id} a={items[i]} now={now} />)
                : <div className="rounded-[10px] bg-well px-3.5 py-3 text-[13px] text-subtle">Nenhuma AT neste dia.</div>}
            </div>
          </div>
        ))}
      </div>
    </Panel>
  );
}
