import type { LucideIcon } from "lucide-react";
import { cn } from "@/lib/utils";

// Vertical history (.timeline), e.g. an approach's touches and responses.

const TONE = {
  neutral: "bg-chip text-fg",
  li: "bg-chip text-li",
  wa: "bg-chip text-wa",
  ok: "bg-ok-soft text-ok",
  warn: "bg-warn-soft text-warn",
  danger: "bg-danger-soft text-danger",
} as const;

export type TimelineItem = { icon: LucideIcon; tone?: keyof typeof TONE; title: string; note?: string; date: string };

export function Timeline({ items }: { items: TimelineItem[] }) {
  return (
    <ol className="flex flex-col">
      {items.map(({ icon: Icon, tone = "neutral", title, note, date }, i) => (
        <li key={i} className="relative grid grid-cols-[28px_minmax(0,1fr)_auto] gap-2.5 py-[7px]">
          {i < items.length - 1 && <span aria-hidden className="absolute top-8 -bottom-1.5 left-[13px] w-[1.5px] bg-line" />}
          <span className={cn("grid size-7 place-items-center rounded-full", TONE[tone])}><Icon className="size-[13px]" aria-hidden /></span>
          <div>
            <b className="text-[13px] text-heading">{title}</b>
            {note && <div className="text-xs text-muted-foreground">{note}</div>}
          </div>
          <span className="text-xs text-subtle tabular-nums">{date}</span>
        </li>
      ))}
    </ol>
  );
}
