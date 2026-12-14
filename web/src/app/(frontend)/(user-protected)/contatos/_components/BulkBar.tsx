'use client';

import { Play, UserX } from "lucide-react";
import { LinkedinIcon } from "@/components/app/ui";
import { Button } from "@/components/ui/button";

/**
 * Bulk actions over the selection (prototype .bulkbar). `onMarkFirst` only for hunters (it marks their own contacts).
 * "Iniciar cadência" starts the waiting contacts that already have a company; the others are skipped.
 */
export function BulkBar({ label, selectAll, busy, onSelectAll, onClear, onDiscard, onStart, onMarkFirst }: {
  /** "Selecionar todos os N do filtro" link text; null hides it. */
  label: string; selectAll: string | null; busy: boolean;
  onSelectAll: () => void; onClear: () => void; onDiscard: () => void; onStart: () => void; onMarkFirst?: () => void;
}) {
  return (
    <div role="region" aria-label="Ações em lote" className="flex flex-wrap items-center gap-3 rounded-card border border-ntec-line bg-ntec-soft/40 px-4 py-2.5 text-[13.5px]">
      <b className="text-heading">{label}</b>
      {selectAll && <Button variant="link" onClick={onSelectAll}>{selectAll}</Button>}
      <Button variant="link" onClick={onClear}>Limpar seleção</Button>
      <span className="flex-1" />
      <Button variant="secondary" size="sm" disabled={busy} onClick={onStart}><Play />Iniciar cadência</Button>
      {onMarkFirst && <Button variant="secondary" size="sm" disabled={busy} onClick={onMarkFirst}><LinkedinIcon />Marcar LinkedIn 1 como enviado hoje</Button>}
      <Button variant="danger-ghost" size="sm" disabled={busy} onClick={onDiscard}><UserX />Descartar</Button>
    </div>
  );
}
