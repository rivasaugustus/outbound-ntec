import type { ReactNode } from "react";
import { RefreshCw, TriangleAlert, type LucideIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

// Empty / error / loading blocks (.empty, .error-box, skeleton).

export function EmptyState({ icon: Icon, title, text, action, celebrate }: {
  icon: LucideIcon; title: string; text?: ReactNode; action?: ReactNode; celebrate?: boolean;
}) {
  return (
    <div className={cn(
      "flex flex-col items-center gap-2 rounded-[20px] px-6 py-9 text-center text-muted-foreground",
      celebrate ? "border border-outline bg-raised" : "border border-dashed border-line-strong"
    )}>
      <Icon className={cn("size-[26px]", celebrate ? "text-ok" : "text-subtle")} aria-hidden />
      <h3>{title}</h3>
      {text && <p className="max-w-[460px] text-[13px]">{text}</p>}
      {action && <div className="mt-2">{action}</div>}
    </div>
  );
}

export function ErrorState({ title = "Não foi possível carregar.", text = "A conexão com o servidor falhou. Seus dados não foram perdidos.", onRetry }: {
  title?: string; text?: string; onRetry?: () => void;
}) {
  return (
    <div role="alert" className="flex items-center gap-3 rounded-[18px] bg-danger-soft p-[18px] text-danger-text">
      <TriangleAlert className="size-5 shrink-0" aria-hidden />
      <div className="flex-1"><b>{title}</b><p className="text-[13px]">{text}</p></div>
      {onRetry && <Button variant="light" size="sm" onClick={onRetry}><RefreshCw />Tentar de novo</Button>}
    </div>
  );
}

/** Placeholder cards while data loads. */
export function LoadingState({ rows = 4 }: { rows?: number }) {
  return (
    <div aria-busy="true" className="flex flex-col gap-3">
      <p className="text-[13px] text-muted-foreground">Carregando…</p>
      {Array.from({ length: rows }, (_, i) => (
        <div key={i} className="rounded-card border border-raised-border bg-raised px-4 py-3.5">
          <div className="h-3.5 w-[38%] animate-pulse rounded-lg bg-white/[.08]" />
          <div className="mt-2.5 h-3 w-[62%] animate-pulse rounded-lg bg-white/[.08]" />
          <div className="mt-3.5 h-1 w-[30%] animate-pulse rounded-lg bg-white/[.08]" />
        </div>
      ))}
    </div>
  );
}
