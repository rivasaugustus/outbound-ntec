'use client';

import { Undo2 } from "lucide-react";
import type { DoneTouch, QueueStep } from "../actions/envios";
import { Button } from "@/components/ui/button";
import { Badge, ChannelBadge } from "@/components/app/ui";

/** "Feitos hoje": undo stays available until the end of the day (only the contact's latest touch). */
export function DoneToday({ done, steps, onUndo }: { done: DoneTouch[]; steps: QueueStep[]; onUndo: (t: DoneTouch) => void }) {
  const step = (n: number) => steps.find((s) => s.step === n);
  return (
    <details className="rounded-card border border-line bg-raised px-4 py-3">
      <summary className="flex cursor-pointer list-none items-center justify-between gap-3">
        <b className="text-heading">Feitos hoje ({done.length})</b>
        <span className="text-[13px] text-muted-foreground">Desfazer fica disponível até o fim do dia</span>
      </summary>
      {done.length === 0 ? <p className="mt-3 text-[13px] text-subtle">Nenhum envio registrado hoje.</p> : (
        <ul className="mt-3 flex max-h-60 flex-col divide-y divide-line overflow-y-auto">
          {done.map((t) => {
            const s = step(t.step);
            return (
              <li key={t.touchId} className="flex items-center justify-between gap-3 py-2 text-[13px]">
                <span className="flex flex-wrap items-center gap-2">
                  <b className="text-heading">{t.name}</b>
                  {s ? <ChannelBadge channel={s.channel} label={s.label} /> : <Badge>Toque {t.step}</Badge>}
                  {t.round > 1 && <Badge tone="warn">R{t.round}</Badge>}
                  {t.isLate && <Badge tone="danger">atrasado</Badge>}
                </span>
                <Button variant="ghost" size="sm" onClick={() => onUndo(t)}><Undo2 />Desfazer</Button>
              </li>
            );
          })}
        </ul>
      )}
    </details>
  );
}
