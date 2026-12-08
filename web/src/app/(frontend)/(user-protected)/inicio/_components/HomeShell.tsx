import type { ReactNode } from "react";

import { CalendarRange } from "lucide-react";
import { EmptyState, ErrorState, LoadingState } from "@/components/app/ui";
import { PageHeader } from "@/components/app/shell/PageHeader";

// Header + state handling shared by the four homes: title "Boas-vindas, <nome>", the role line,
// the role switcher (multi-role people) and the screen's main action.

export function HomeShell({ title, sub, stats, action, switcher, state, onRetry, children }: {
  title: string; sub: string; stats?: ReactNode; action?: ReactNode; switcher?: ReactNode;
  state: "error" | "loading" | "noWeek" | "ok"; onRetry: () => void; children?: ReactNode;
}) {
  return (
    <>
      <PageHeader title={title} sub={sub} stats={state === "ok" ? stats : undefined} actions={<>{switcher}{action}</>} />
      {state === "error" ? <ErrorState onRetry={onRetry} />
        : state === "loading" ? <LoadingState rows={6} />
        : state === "noWeek" ? <EmptyState icon={CalendarRange} title="Nenhuma semana em andamento" text="O Início mostra a semana atual do ciclo. Ela aparece quando o LO cadastrar as semanas (Ciclos e semanas)." />
        : children}
    </>
  );
}
