'use client';

import { Pencil } from "lucide-react";
import { Badge, Avatar, Table, TableWrap, Td, Th, Tr } from "@/components/app/ui";
import { weekCode } from "@/lib/period-label";
import { cn } from "@/lib/utils";
import { cellKey, cellLabel } from "../_utils/grid";
import type { Allocation } from "../actions/allocations";

export type GridWeek = { id: string; number: number };
export type GridHunter = { id: string; displayName: string };

/** Hunters × weeks; each cell opens the sector picker. */
export function AllocationGrid({ hunters, weeks, currentWeekId, cells, editable, onEdit }: {
  hunters: GridHunter[]; weeks: GridWeek[]; currentWeekId: string | null; cells: Map<string, Allocation>;
  editable: boolean; onEdit: (hunter: GridHunter, week: GridWeek) => void;
}) {
  return (
    <TableWrap>
      <Table>
        <thead>
          <tr>
            <Th>Hunter</Th>
            {weeks.map((w) => <Th key={w.id}>{weekCode(w.number)} {w.id === currentWeekId && <Badge tone="primary">atual</Badge>}</Th>)}
          </tr>
        </thead>
        <tbody>
          {hunters.map((h) => (
            <Tr key={h.id}>
              <Td><span className="flex items-center gap-2"><Avatar memberId={h.id} name={h.displayName} /><b className="text-heading">{h.displayName}</b></span></Td>
              {weeks.map((w) => {
                const label = cellLabel(cells.get(cellKey(w.id, h.id)));
                return (
                  <Td key={w.id}>
                    <button
                      type="button"
                      disabled={!editable}
                      onClick={() => onEdit(h, w)}
                      aria-label={`${h.displayName}, ${weekCode(w.number)}: ${label ?? "sem alocação"}`}
                      className={cn(
                        "flex min-h-[34px] w-full cursor-pointer items-center justify-between gap-2 rounded-control px-2 py-1.5 text-left text-[13px] hover:bg-chip disabled:cursor-default disabled:hover:bg-transparent",
                        label ? "border border-line text-heading" : "border border-dashed border-line-strong text-subtle"
                      )}
                    >
                      <span>{label ?? "sem alocação"}</span>
                      {editable && <Pencil className="size-3.5 shrink-0 opacity-60" aria-hidden />}
                    </button>
                  </Td>
                );
              })}
            </Tr>
          ))}
        </tbody>
      </Table>
    </TableWrap>
  );
}
