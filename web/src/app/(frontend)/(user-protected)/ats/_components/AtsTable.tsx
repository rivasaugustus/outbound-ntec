'use client';

import type { AtItem } from "../actions/ats";
import { cnOf, dayOf, hunterOf, meetingOf, prospectOf, SOURCE_LABEL, wasLabel } from "../_utils/ats";

import { GitMerge } from "lucide-react";
import { AtStatusBadge, Badge, DataTable, type Column } from "@/components/app/ui";

/** ATs table (prototype 5.8). Hunters don't see the Hunter column (they only see their own). */
export function AtsTable({ items, showHunter, onOpen }: { items: AtItem[]; showHunter: boolean; onOpen: (a: AtItem) => void }) {
  const columns: Column<AtItem>[] = [
    { key: "reg", header: "Registro", className: "tabular-nums", cell: (a) => dayOf(a.bookedAt) },
    {
      key: "meet", header: "Reunião", className: "whitespace-nowrap tabular-nums",
      cell: (a) => { const was = wasLabel(a); return <>{meetingOf(a.scheduledCurrent)}{was && <span className="ml-1.5 text-xs text-warn-text">{was}</span>}</>; },
    },
    {
      key: "who", header: "Prospect · empresa",
      cell: (a) => {
        const p = prospectOf(a);
        return (
          <button type="button" className="text-left" onClick={(e) => { e.stopPropagation(); onOpen(a); }} aria-label={`Abrir AT de ${p.name}`}>
            <div className="font-semibold text-heading">{p.name}</div>
            <div className="text-xs text-muted-foreground">{p.company}</div>
          </button>
        );
      },
    },
    ...(showHunter ? [{ key: "hunter", header: "Hunter", cell: (a: AtItem) => hunterOf(a) ?? <span className="text-warn-text">não identificado</span> }] : []),
    { key: "cn", header: "CN", cell: cnOf },
    { key: "status", header: "Status", cell: (a) => <AtStatusBadge status={a.status} /> },
    { key: "stage", header: "Etapa no Pipedrive", className: "text-[13px]", cell: (a) => a.stageName ?? <span className="text-subtle">—</span> },
    { key: "queue", header: <span className="sr-only">Conciliação</span>, cell: (a) => (a.inQueue ? <Badge tone="warn"><GitMerge aria-hidden />Na fila de conciliação</Badge>
      : a.externalSource ? <Badge tone="outline">{SOURCE_LABEL[a.externalSource]}</Badge> : null) },
  ];
  return <DataTable rows={items} columns={columns} rowId={(a) => a.id} rowLabel={(a) => prospectOf(a).name} onRowClick={onOpen} />;
}
