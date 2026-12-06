import type { ReactNode } from "react";
import Link from "next/link";
import { sparkPoints } from "../_utils/inicio";

import { ChevronRight } from "lucide-react";
import { cn } from "@/lib/utils";

// Small pieces of Início: sparkline (static: a stat tile skips the hover layer), tile, list row.

export function Spark({ values, goal = null, label }: { values: (number | null)[]; goal?: number | null; label: string }) {
  const s = sparkPoints(values, 96, 32, goal);
  if (!s) return null;
  const last = s.pts.at(-1)!;
  return (
    <svg width={96} height={32} viewBox="0 0 96 32" role="img" aria-label={label} className="shrink-0">
      {s.goalY !== null && <line x1={0} x2={96} y1={s.goalY} y2={s.goalY} className="stroke-line-strong" strokeDasharray="3 3" strokeWidth={1} />}
      <polyline points={s.pts.map((p) => p.join(",")).join(" ")} fill="none" className="stroke-subtle" strokeWidth={2} strokeLinejoin="round" strokeLinecap="round" />
      <circle cx={last[0]} cy={last[1]} r={4} className="fill-ntec stroke-panel" strokeWidth={2} />
    </svg>
  );
}

export function Tile({ label, value, delta, href, attention, children }: {
  label: string; value: ReactNode; delta?: { text: string; good: boolean | null } | null; href: string; attention?: boolean; children?: ReactNode;
}) {
  return (
    <Link href={href} className={cn("flex flex-col gap-1 rounded-card border border-raised-border bg-raised px-4 py-3 hover:border-line-strong", attention && "bg-[linear-gradient(90deg,var(--color-danger-soft),transparent_60%)] shadow-[inset_2px_0_0_var(--color-danger)]")}>
      <span className={cn("text-[12.5px] font-[550] text-muted-foreground", attention && "text-danger-text")}>{label}</span>
      <div className="flex items-end justify-between gap-3">
        <div>
          <div className="text-[28px] leading-[34px] font-bold tracking-[-.02em] text-heading tabular-nums [&_small]:text-base [&_small]:font-semibold [&_small]:text-muted-foreground">{value}</div>
          {delta && <div className={cn("text-[12.5px]", delta.good === null ? "text-muted-foreground" : delta.good ? "text-ok" : "text-warn-text")}>{delta.text}</div>}
        </div>
        {children}
      </div>
    </Link>
  );
}

export function Row({ href, icon, title, text, tone }: { href: string; icon: ReactNode; title: ReactNode; text?: ReactNode; tone?: "danger" | "ok" | "neutral" }) {
  return (
    <Link href={href} className="grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-3 rounded-[10px] px-2 py-2.5 hover:bg-chip">
      <span className={cn("grid size-8 place-items-center rounded-full bg-chip text-muted-foreground [&_svg]:size-4", tone === "danger" && "bg-danger-soft text-danger-text", tone === "ok" && "bg-ok-soft text-ok")}>{icon}</span>
      <div className="min-w-0">
        <b className="block text-[13.5px] font-semibold text-heading">{title}</b>
        {text && <div className="truncate text-[12.5px] text-muted-foreground">{text}</div>}
      </div>
      <ChevronRight className="size-4 text-subtle" aria-hidden />
    </Link>
  );
}
