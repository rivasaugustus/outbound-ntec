'use client';

import { Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge, Table, TableWrap, Td, Th, Tr, type BadgeTone } from "@/components/app/ui";
import { ddmm } from "@/lib/date-only";
import { KIND_LABEL, STATUS_LABEL } from "../_utils/cycles";
import type { CycleRow, CycleStatus } from "../actions/types";

const TONE: Record<CycleStatus, { tone?: BadgeTone; dot?: string }> = {
  ACTIVE: { tone: "ok" },
  PLANNED: { dot: "var(--color-li)" },
  CLOSED: {},
};

/** All periods (cycles and hackathons). Click a row to edit its weeks below. */
export function CyclesTable({ cycles, selectedId, onSelect, onActivate, onDelete }: {
  cycles: CycleRow[]; selectedId: string | null;
  onSelect: (id: string) => void; onActivate: (c: CycleRow) => void; onDelete: (c: CycleRow) => void;
}) {
  return (
    <TableWrap>
      <Table>
        <thead><tr><Th>Código</Th><Th>Tipo</Th><Th>Status</Th><Th>Datas</Th><Th align="right">Semanas</Th><Th /></tr></thead>
        <tbody>
          {cycles.map((c) => (
            <Tr key={c.id} selected={c.id === selectedId} className="cursor-pointer" onClick={() => onSelect(c.id)}>
              <Td className="font-semibold text-heading">{c.code}</Td>
              <Td>{KIND_LABEL[c.kind]}</Td>
              <Td><Badge {...TONE[c.status]}>{STATUS_LABEL[c.status]}</Badge></Td>
              <Td className="tabular-nums">{ddmm(c.startsOn)} a {c.endsOn ? ddmm(c.endsOn) : "sem fim"}</Td>
              <Td align="right">{c._count.weeks}</Td>
              <Td align="right" onClick={(e) => e.stopPropagation()}>
                {c.status === "PLANNED" && (
                  <div className="flex justify-end gap-1">
                    <Button variant="secondary" size="sm" onClick={() => onActivate(c)}>Ativar</Button>
                    {c._count.weeks === 0 && (
                      <Button variant="danger-ghost" size="icon-sm" aria-label={`Excluir ${c.code}`} onClick={() => onDelete(c)}><Trash2 /></Button>
                    )}
                  </div>
                )}
              </Td>
            </Tr>
          ))}
        </tbody>
      </Table>
    </TableWrap>
  );
}
