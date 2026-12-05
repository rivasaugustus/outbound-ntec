'use client';

import type { Conversation } from "../actions/conversations";
import { dueLabel, stageOf } from "../_utils/conversations";

import { Badge, Board, BoardCard, BoardColumn } from "@/components/app/ui";

const COLUMNS = [["respondeu", "Respondeu"], ["followup", "Follow-up"]] as const;

/** Quadro: cards move only through actions (no dragging). The "AT marcada" column comes with A4. */
export function ConversationBoard({ items, today }: { items: Conversation[]; today: string }) {
  return (
    <section className="panel flex flex-col gap-3.5">
      <Board label="Quadro de conversas">
        {COLUMNS.map(([key, label]) => {
          const col = items.filter((c) => stageOf(c) === key);
          return (
            <BoardColumn key={key} label={label} count={col.length} attention={col.some((c) => c.nextFollowUp?.late)}>
              {col.length ? col.map((c) => {
                const f = c.nextFollowUp;
                const due = f && dueLabel(f.dueOn, today);
                return (
                  <BoardCard key={c.approachId} label={c.contact.name} attention={!!f?.late}>
                    <h3 className="text-[14.5px] font-bold leading-[19px] text-heading">{c.contact.name}</h3>
                    <span className="text-[12.5px] text-muted-foreground">{c.contact.company?.name ?? "sem empresa"} · {c.contact.jobTitle || "sem cargo"}</span>
                    {f && due && <span className="flex flex-wrap items-center gap-1.5 text-[12.5px]">{f.title}<Badge tone={due.tone}>{due.text}</Badge></span>}
                  </BoardCard>
                );
              }) : undefined}
            </BoardColumn>
          );
        })}
      </Board>
      <p className="text-xs text-subtle">O card só muda de coluna pelas ações (criar ou concluir follow-up). Não há arrastar.</p>
    </section>
  );
}
