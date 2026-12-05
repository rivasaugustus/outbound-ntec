'use client';

import type { ReactNode } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Table, TableWrap, Td, Th, Tr } from "./table";

// Server-paginated table with row selection (prototype Contatos: .table-wrap + .t + pager).
// Filters, the bulk bar and "todos do filtro" live in the page; this only renders rows.

export type Column<T> = { key: string; header: ReactNode; cell: (row: T) => ReactNode; align?: "right"; className?: string };

export function DataTable<T>({ rows, columns, rowId, rowLabel, selected, allSelected, onToggle, onTogglePage, onRowClick }: {
  rows: T[];
  columns: Column<T>[];
  rowId: (row: T) => string;
  /** For the row checkbox's aria-label ("Selecionar <label>"). */
  rowLabel: (row: T) => string;
  /** Without `selected`, no selection column. */
  selected?: ReadonlySet<string>;
  /** "Todos do filtro": every row shows as selected. */
  allSelected?: boolean;
  onToggle?: (id: string) => void;
  onTogglePage?: () => void;
  onRowClick?: (row: T) => void;
}) {
  const selectable = !!selected;
  const isSel = (id: string) => !!allSelected || !!selected?.has(id);
  const pageChecked = rows.length > 0 && rows.every((r) => isSel(rowId(r)));
  return (
    <TableWrap>
      <Table>
        <thead>
          <tr>
            {selectable && (
              <Th className="w-10">
                <input type="checkbox" className="size-4 accent-ntec" checked={pageChecked} onChange={() => onTogglePage?.()} aria-label="Selecionar a página" />
              </Th>
            )}
            {columns.map((c) => <Th key={c.key} align={c.align} className={c.className}>{c.header}</Th>)}
          </tr>
        </thead>
        <tbody>
          {rows.map((r) => {
            const id = rowId(r);
            return (
              <Tr key={id} selected={selectable && isSel(id)} onClick={onRowClick ? () => onRowClick(r) : undefined} className={onRowClick ? "cursor-pointer" : undefined}>
                {selectable && (
                  <Td onClick={(e) => e.stopPropagation()}>
                    <input type="checkbox" className="size-4 accent-ntec" checked={isSel(id)} onChange={() => onToggle?.(id)} aria-label={`Selecionar ${rowLabel(r)}`} />
                  </Td>
                )}
                {columns.map((c) => <Td key={c.key} align={c.align} className={c.className}>{c.cell(r)}</Td>)}
              </Tr>
            );
          })}
        </tbody>
      </Table>
    </TableWrap>
  );
}

/** "1–50 de 312" + previous/next. */
export function Pager({ page, pageSize, total, onPage }: { page: number; pageSize: number; total: number; onPage: (page: number) => void }) {
  const last = Math.max(1, Math.ceil(total / pageSize));
  const from = total === 0 ? 0 : (page - 1) * pageSize + 1;
  const to = Math.min(total, page * pageSize);
  return (
    <nav aria-label="Paginação" className="flex items-center justify-between gap-3 text-[13px] text-muted-foreground">
      <span className="tabular-nums">{from}–{to} de {total}</span>
      <div className="flex items-center gap-1.5">
        <Button variant="outline" size="icon-sm" disabled={page <= 1} onClick={() => onPage(page - 1)} aria-label="Página anterior"><ChevronLeft /></Button>
        <span className="px-1 tabular-nums">{page} / {last}</span>
        <Button variant="outline" size="icon-sm" disabled={page >= last} onClick={() => onPage(page + 1)} aria-label="Próxima página"><ChevronRight /></Button>
      </div>
    </nav>
  );
}
