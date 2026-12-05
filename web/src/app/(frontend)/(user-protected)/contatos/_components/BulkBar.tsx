'use client';

import { UserX } from "lucide-react";
import { Button } from "@/components/ui/button";

/** Bulk actions over the selection (prototype .bulkbar). "Marcar LinkedIn 1 como enviado" comes with A3. */
export function BulkBar({ label, selectAll, busy, onSelectAll, onClear, onDiscard }: {
  /** "Selecionar todos os N do filtro" link text; null hides it. */
  label: string; selectAll: string | null; busy: boolean;
  onSelectAll: () => void; onClear: () => void; onDiscard: () => void;
}) {
  return (
    <div role="region" aria-label="Ações em lote" className="flex flex-wrap items-center gap-3 rounded-card border border-ntec-line bg-ntec-soft/40 px-4 py-2.5 text-[13.5px]">
      <b className="text-heading">{label}</b>
      {selectAll && <Button variant="link" onClick={onSelectAll}>{selectAll}</Button>}
      <Button variant="link" onClick={onClear}>Limpar seleção</Button>
      <span className="flex-1" />
      <Button variant="danger-ghost" size="sm" disabled={busy} onClick={onDiscard}><UserX />Descartar</Button>
    </div>
  );
}
