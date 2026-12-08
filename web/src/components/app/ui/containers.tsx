import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

// Surfaces: Panel (.panel with optional head) and Card (.card, `attention` = red edge).

export function Panel({ title, description, actions, flat, className, children }: {
  title?: ReactNode; description?: ReactNode; actions?: ReactNode; flat?: boolean; className?: string; children?: ReactNode;
}) {
  return (
    <section className={cn("panel", flat && "bg-none bg-panel-flat", className)}>
      {(title || actions) && (
        <div className="mb-3.5 flex flex-wrap items-start justify-between gap-4">
          <div>
            {title && <h2>{title}</h2>}
            {description && <p className="mt-[3px] text-[13px] leading-[18px] text-muted-foreground">{description}</p>}
          </div>
          {actions && <div className="flex items-center gap-2">{actions}</div>}
        </div>
      )}
      {children}
    </section>
  );
}

export function Card({ attention, className, children }: { attention?: boolean; className?: string; children: ReactNode }) {
  return (
    <div className={cn(
      "rounded-card border border-raised-border bg-raised px-4 py-3.5 shadow-[inset_0_1px_0_rgba(255,248,235,.05)]",
      attention && "bg-[linear-gradient(90deg,var(--color-danger-soft),transparent_40%)] shadow-[inset_2px_0_0_var(--color-danger)]",
      className
    )}>
      {children}
    </div>
  );
}
