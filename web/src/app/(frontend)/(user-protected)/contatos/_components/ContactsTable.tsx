'use client';

import { ddmm } from "@/lib/date-only";
import { cn } from "@/lib/utils";
import { trackSteps, type StepDef } from "../_utils/contacts";
import type { ContactItem } from "../actions/contacts";

import { RotateCcw } from "lucide-react";
import { ApproachStatusBadge, Badge, CadenceTrack, DataTable, FlagBadge, Avatar, PersonaBadge, type Column } from "@/components/app/ui";

/** Contatos rows (prototype table). "Próximo envio": a pending resumption's date, else the next touch (red when late). */
export function ContactsTable({ items, steps, leader, selected, allSelected, onToggle, onTogglePage, onOpen }: {
  items: ContactItem[]; steps: StepDef[]; leader: boolean;
  selected: ReadonlySet<string>; allSelected: boolean;
  onToggle: (id: string) => void; onTogglePage: () => void; onOpen: (row: ContactItem) => void;
}) {
  const columns: Column<ContactItem>[] = [
    {
      key: "contact", header: "Contato", cell: (r) => (
        <>
          <div className="font-semibold text-heading">{r.contact.name}</div>
          <div className="text-xs text-muted-foreground">{r.contact.jobTitle || <span className="text-warn-text">sem cargo</span>}</div>
          {r.flags.some((f) => f !== "sem cargo" && f !== "sem empresa") && (
            <div className="mt-1 flex gap-1">{r.flags.filter((f) => f !== "sem cargo" && f !== "sem empresa").map((f) => <FlagBadge key={f}>{f}</FlagBadge>)}</div>
          )}
        </>
      ),
    },
    {
      key: "company", header: "Empresa", cell: (r) => r.contact.company
        ? <><div>{r.contact.company.name}</div><div className="text-xs text-muted-foreground">{r.contact.company.subsector?.name ?? r.contact.company.sector.name}</div></>
        : <span className="text-warn-text">sem empresa</span>,
    },
    ...(leader ? [{ key: "hunter", header: "Hunter", cell: (r: ContactItem) => <span className="inline-flex items-center gap-2"><Avatar memberId={r.member.id} name={r.member.displayName} />{r.member.displayName.split(" ")[0]}</span> }] : []),
    { key: "persona", header: "Persona", cell: (r) => r.contact.persona ? <PersonaBadge name={r.contact.persona.label} confirmed={r.contact.personaConfirmed} /> : <span className="text-subtle">—</span> },
    { key: "track", header: "Cadência", cell: (r) => <CadenceTrack steps={trackSteps(steps, r.touches, r.currentRound, r.contact.noWhatsapp, r.dueSteps, !r.contact.phone?.trim())} round={r.currentRound} /> },
    {
      key: "next", header: "Próximo envio", className: "whitespace-nowrap", cell: (r) => r.pendingResumption
        ? <Badge tone="warn"><RotateCcw aria-hidden />{ddmm(r.pendingResumption.resumeOn)}</Badge>
        : r.next
          ? <span className={cn(r.next.late && "text-danger-text")}>{r.next.label} · {ddmm(r.next.plannedOn)}{r.next.late && " · atrasado"}</span>
          : <span className="text-subtle">—</span>,
    },
    { key: "status", header: "Situação", cell: (r) => <ApproachStatusBadge status={r.status} /> },
    {
      key: "response", header: "Resposta", cell: (r) => r.response
        ? <Badge tone={r.response.kind === "POSITIVE" ? "ok" : "danger"}>{r.response.kind === "POSITIVE" ? "Positiva" : "Negativa"}</Badge>
        : <span className="text-subtle">—</span>,
    },
    { key: "connected", header: "Conexão", align: "right", cell: (r) => (r.connectedOn ? ddmm(r.connectedOn) : "—") },
  ];
  return (
    <DataTable rows={items} columns={columns} rowId={(r) => r.id} rowLabel={(r) => r.contact.name}
      selected={selected} allSelected={allSelected} onToggle={onToggle} onTogglePage={onTogglePage} onRowClick={onOpen} />
  );
}
