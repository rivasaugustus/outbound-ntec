import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

// Board view (prototype .board / .col / .kcard): one column per stage, small cards.

export function Board({ label, children }: { label: string; children: ReactNode }) {
  return <div role="list" aria-label={label} className="grid auto-cols-[minmax(220px,1fr)] grid-flow-col gap-3 overflow-x-auto pb-1">{children}</div>;
}

/** A column: cards on top, "label count" at the foot (red when something is late). */
export function BoardColumn({ label, count, attention, children }: { label: string; count: number; attention?: boolean; children?: ReactNode }) {
  return (
    <section role="listitem" aria-label={`${label}: ${count}`} className={cn("flex min-h-[260px] flex-col gap-2 rounded-col bg-col p-2 shadow-[inset_0_1px_0_rgba(255,248,235,.04)]", attention && "shadow-[inset_0_0_0_1px_rgba(242,102,109,.25)]")}>
      {children ?? <p className="p-2.5 text-center text-[13px] text-subtle">Nada aqui.</p>}
      <div className={cn("mt-auto pt-2 pb-1 text-center text-[12.5px] font-medium text-muted-foreground", attention && "text-danger-text")}>
        {label}<b className="ml-1 font-semibold text-fg">{count}</b>
      </div>
    </section>
  );
}

export function BoardCard({ attention, label, className, children }: { attention?: boolean; label?: string; className?: string; children: ReactNode }) {
  return (
    <article aria-label={label} className={cn(
      "flex flex-col gap-[7px] rounded-card border border-raised-border bg-raised px-[13px] py-3 shadow-[inset_0_1px_0_rgba(255,248,235,.06)]",
      attention && "bg-[linear-gradient(90deg,var(--color-danger-soft),transparent_55%)] shadow-[inset_2px_0_0_var(--color-danger)]",
      className
    )}>
      {children}
    </article>
  );
}
