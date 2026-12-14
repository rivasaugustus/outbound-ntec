'use client';

import { Pencil, TriangleAlert } from "lucide-react";
import type { QueueItem } from "../actions/envios";
import { errorText } from "@/lib/report-client-error";

import { Button } from "@/components/ui/button";
import { Card } from "@/components/app/ui";

/**
 * A queue card that failed to render (plan 003): the rest of the queue keeps working. Shows who it is
 * and the error; nothing is marked from here (the hunter opens the contact or skips it).
 */
export function BrokenCard({ item, error, onFix, compact = false }: { item: QueueItem; error: Error; onFix: () => void; compact?: boolean }) {
  const name = typeof item?.contact?.name === "string" ? item.contact.name : "Contato";
  return (
    <Card attention className="flex flex-col gap-2">
      <div className="flex flex-wrap items-center gap-2">
        <TriangleAlert className="size-4 shrink-0 text-danger-text" aria-hidden />
        <b className="text-heading">{name}</b>
        <span className="text-[13px] text-danger-text">não deu para mostrar este card</span>
      </div>
      {!compact && <code className="block break-all font-mono text-[12px] text-muted-foreground">{errorText(error)}</code>}
      <p className="text-[12.5px] text-muted-foreground">O erro foi registrado. Nada foi marcado para este contato. Os outros cards seguem normais.</p>
      <div><Button variant="secondary" size="sm" onClick={onFix}><Pencil />Abrir ficha do contato</Button></div>
    </Card>
  );
}
