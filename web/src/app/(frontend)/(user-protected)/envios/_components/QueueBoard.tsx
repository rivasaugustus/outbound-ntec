'use client';

import { Check, Pencil } from "lucide-react";
import type { QueueItem, QueueToday } from "../actions/envios";
import type { Values } from "@/lib/outbound/message";
import { compose, manualKey, stepTabs, trackStates } from "../_utils/envios";
import { ddmm } from "@/lib/date-only";

import { Button } from "@/components/ui/button";
import { Badge, Board, BoardCard, BoardColumn, CadenceTrack } from "@/components/app/ui";
import { ErrorBoundary } from "@/components/app/ErrorBoundary";
import { BrokenCard } from "./BrokenCard";
import type { CardHandlers } from "./TodayQueue";

const PER_COLUMN = 30;

/** "Quadro do dia": one column per step. Copying the message and fixing data stay in the Fila. */
export function QueueBoard({ q, busy, sent, handlers, manual }: { q: QueueToday; busy: Set<string>; sent: Set<string>; handlers: Pick<CardHandlers, "onSent" | "onFix">; manual: Record<string, Values> }) {
  return (
    <section className="panel flex flex-col gap-3.5">
      <div>
        <h2>Quadro do dia</h2>
        <p className="mt-[3px] text-[13px] text-muted-foreground">Uma coluna por passo da cadência. Para copiar a mensagem, use a Fila.</p>
      </div>
      <Board label="Quadro do dia">
        {stepTabs(q.steps, q.items).map((col) => {
          const items = q.items.filter((i) => i.step === col.step);
          return (
            <BoardColumn key={col.step} label={col.label} count={col.count} attention={col.late > 0}>
              {items.length ? <>
                {items.slice(0, PER_COLUMN).map((i) => (
                  <ErrorBoundary key={manualKey(i)} where="envios:board-card" resetKey={i} fallback={(e) => <BrokenCard compact item={i} error={e} onFix={() => handlers.onFix(i)} />}>
                    <BoardEntry i={i} busy={busy} sent={sent} handlers={handlers} manual={manual} />
                  </ErrorBoundary>
                ))}
                {items.length > PER_COLUMN && <p className="text-center text-[12.5px] text-subtle">+{items.length - PER_COLUMN} na Fila</p>}
              </> : undefined}
            </BoardColumn>
          );
        })}
      </Board>
    </section>
  );
}

function BoardEntry({ i, busy, sent, handlers, manual }: { i: QueueItem; busy: Set<string>; sent: Set<string>; handlers: Pick<CardHandlers, "onSent" | "onFix">; manual: Record<string, Values> }) {
  const c = compose(i, manual[i.approachId]);
  // like the Fila: only missing contact data blocks it (no template doesn't)
  const missing = !!c && c.data.length > 0;
  const done = sent.has(manualKey(i));
  return (
    <BoardCard label={i.contact.name} attention={i.late}>
      <div className="flex items-center justify-between gap-2">
        <span className="flex gap-1.5">
          {i.round > 1 && <Badge tone="warn">Rodada {i.round}</Badge>}
          {c && c.data.length > 0 && <Badge tone="warn">dados faltando</Badge>}
        </span>
        <span className={i.late ? "text-xs text-danger-text" : "text-xs text-muted-foreground"}>{i.late ? "atrasado · " : ""}previsto {ddmm(i.plannedOn)}</span>
      </div>
      <h3 className="text-[14.5px] font-bold leading-[19px] text-heading">{i.contact.name}</h3>
      <div className="text-[12.5px] text-muted-foreground">{i.contact.jobTitle || i.contact.headline || "sem cargo"} · {i.contact.company?.name ?? "sem empresa"}</div>
      <CadenceTrack steps={trackStates(i.track)} round={i.round} />
      <div className="mt-1 flex items-center justify-between gap-2">
        <span className="font-mono text-[12px] text-muted-foreground">{i.message?.code ?? "sem modelo"}</span>
        <span className="flex items-center gap-1">
          <Button variant="ghost" size="icon-sm" aria-label={`Editar ${i.contact.name}`} title="Editar os dados do contato" onClick={() => handlers.onFix(i)}><Pencil /></Button>
          {done
            ? <Badge tone="ok"><Check />Enviado</Badge>
            : <Button size="sm" disabled={missing || busy.has(i.approachId)} title={missing ? "Complete os dados (lápis)" : undefined} onClick={() => handlers.onSent(i)}><Check />Enviado</Button>}
        </span>
      </div>
    </BoardCard>
  );
}
