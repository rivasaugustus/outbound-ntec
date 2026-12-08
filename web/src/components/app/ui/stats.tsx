import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

// Numbers: header stat (.stat), KPI card (.kpi) and KPI strip (.kpi-strip).

type Emphasis = "none" | "lead" | "alert";

/** Right-aligned number + label for the page header's `stats` slot. */
export function Stat({ value, label, emphasis = "none" }: { value: ReactNode; label: string; emphasis?: Emphasis }) {
  return (
    <div className="text-right leading-none">
      <b className="block text-[28px] leading-8 font-bold tracking-[-.02em] text-heading tabular-nums">{value}</b>
      <span className={cn("whitespace-nowrap text-xs leading-4 text-muted-foreground", emphasis === "lead" && "text-ntec-text", emphasis === "alert" && "text-danger-text")}>{label}</span>
    </div>
  );
}

export function KpiCard({ label, value, foot, emphasis = "none" }: { label: string; value: ReactNode; foot?: ReactNode; emphasis?: Emphasis }) {
  return (
    <div className={cn(
      "flex flex-col gap-1 rounded-card border border-raised-border bg-raised px-4 py-3.5",
      emphasis === "lead" && "border-outline",
      emphasis === "alert" && "bg-[linear-gradient(90deg,var(--color-danger-soft),transparent_60%)] shadow-[inset_2px_0_0_var(--color-danger)]"
    )}>
      <span className={cn("text-[12.5px] font-[550] text-muted-foreground", emphasis === "alert" && "text-danger-text")}>{label}</span>
      <span className="text-4xl leading-[42px] font-bold tracking-[-.02em] text-heading tabular-nums">{value}</span>
      {foot && <span className="text-[12.5px] text-muted-foreground">{foot}</span>}
    </div>
  );
}

/** Row of up to 5 numbers in one panel. */
export function KpiStrip({ items }: { items: { label: string; value: ReactNode; alert?: boolean }[] }) {
  return (
    <div className="grid overflow-hidden rounded-[20px] border border-panel-border bg-panel" style={{ gridTemplateColumns: `repeat(${items.length}, minmax(0, 1fr))` }}>
      {items.map((it, i) => (
        <div key={it.label} className={cn("px-[18px] py-3.5", i > 0 && "border-l border-line", it.alert && "bg-[linear-gradient(180deg,var(--color-danger-soft),transparent)]")}>
          <div className="text-[28px] leading-[34px] font-bold tracking-[-.02em] text-heading tabular-nums">{it.value}</div>
          <div className={cn("text-[12.5px] text-muted-foreground", it.alert && "text-danger-text")}>{it.label}</div>
        </div>
      ))}
    </div>
  );
}
