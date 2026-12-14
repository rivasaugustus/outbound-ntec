'use client';

import { useState } from "react";
import toast from "react-hot-toast";
import { CadenceLegend, Pager, Panel } from "@/components/app/ui";
import { ApproachTimeline, BulkBar, ContactFiltersBar, ContactForm, ContactsTable, OtherApproaches } from "@/frontend/(user-protected)/contatos/_components";
import { EMPTY_FILTERS, selectionLabel, timelineEvents, type StepDef } from "@/frontend/(user-protected)/contatos/_utils/contacts";
import type { ContactDetail, ContactItem } from "@/frontend/(user-protected)/contatos/actions/contacts";

// Contatos (B3b) with sample data.
const D = (d: string) => `2026-11-${d}T00:00:00.000Z`;
const steps: StepDef[] = [
  { step: 1, label: "LinkedIn 1", channel: "LINKEDIN", active: true }, { step: 2, label: "WhatsApp 1", channel: "WHATSAPP", active: true },
  { step: 3, label: "LinkedIn 2", channel: "LINKEDIN", active: true }, { step: 4, label: "WhatsApp 2", channel: "WHATSAPP", active: true },
];
const C = (id: string, name: string, o: Partial<ContactItem> = {}, c: Partial<ContactItem["contact"]> = {}): ContactItem => ({
  id, status: "IN_CADENCE", currentRound: 1, connectedOn: D("18"), cadenceStartOn: D("19"), importedAt: D("18"), week: { id: "w7", number: 7 },
  member: { id: "ana", displayName: "Ana Ribeiro" }, touches: [], response: null, pendingResumption: null, next: null, dueSteps: o.next ? [{ step: o.next.step, late: o.next.late }] : [], flags: [], ...o,
  contact: {
    id, name, jobTitle: "Gerente de Operações", headline: "", phone: "(11) 98765-1020", noWhatsapp: false,
    company: { id: "h", name: "Hospital Santa Aurora", sector: { name: "Saúde" }, subsector: { name: "Hospitais" } },
    persona: { id: "op", label: "Owner da Operação" }, personaConfirmed: true, ...c,
  },
});
const sent = (step: number, d: string) => ({ step, round: 1, skipped: false, isLate: false, sentOn: D(d) });
const items: ContactItem[] = [
  C("1", "Leticia Moraes", { touches: [sent(1, "19"), sent(2, "24")], status: "CONVERSATION", response: { kind: "POSITIVE", respondedOn: D("25"), originStep: 2, round: 1 } }),
  C("2", "Thiago Rocha", { status: "WAITING", cadenceStartOn: null, flags: ["sem empresa", "sem cargo"] }, { company: null, jobTitle: "", personaConfirmed: false }),
  C("3", "Amanda Furtado", { touches: [sent(1, "19")], flags: ["sem telefone"], next: { step: 3, label: "LinkedIn 2", channel: "LINKEDIN", plannedOn: "2026-11-21", late: true }, dueSteps: [{ step: 3, late: true }, { step: 2, late: false }] }, { phone: null }),
  C("5", "Rafael Duarte", { touches: [sent(1, "24")], next: { step: 2, label: "WhatsApp 1", channel: "WHATSAPP", plannedOn: "2026-11-25", late: false } }),
  C("4", "Pedro Antunes", { currentRound: 2, pendingResumption: { resumeOn: "2027-01-12T00:00:00.000Z" }, touches: [{ ...sent(1, "19"), round: 1 }] }, { noWhatsapp: true }),
];
const detail: ContactDetail = {
  ...items[0], today: "2026-11-27", canReply: false,
  history: {
    closeReason: null,
    cycle: { code: "26.2" },
    touches: [
      { step: 1, round: 1, channel: "LINKEDIN", plannedOn: D("19"), sentOn: D("19"), isLate: false, skipped: false, template: { code: "IN01", version: 3 } },
      { step: 2, round: 1, channel: "WHATSAPP", plannedOn: D("20"), sentOn: D("20"), isLate: false, skipped: false, template: { code: "WT01", version: 2 } },
      { step: 3, round: 1, channel: "LINKEDIN", plannedOn: D("21"), sentOn: D("24"), isLate: true, skipped: false, template: { code: "IN02", version: 2 } },
    ],
    responses: [{ kind: "POSITIVE", respondedOn: D("25"), originStep: 3, round: 1 }],
    resumptions: [{ resumeOn: "2027-01-12T00:00:00.000Z", reason: "pediu para falar depois das férias", createdAt: "2026-11-24T15:00:00.000Z", resumedAt: null, startedRound: null }],
    followUps: [{ id: "f", title: "Mandar horários para AT", dueOn: D("26"), doneAt: "2026-11-26T14:00:00.000Z" }],
  },
  otherApproaches: [{ id: "o", status: "DONE", importedAt: "2026-03-10T15:00:00.000Z", closedAt: "2026-06-12T15:00:00.000Z", cycle: { code: "26.1" }, member: { displayName: "Carla Nunes" }, _count: { touches: 3 } }],
};

export function GalleryContatos() {
  const [filters, setFilters] = useState(EMPTY_FILTERS);
  const [selected, setSelected] = useState<Set<string>>(new Set(["3"]));
  const toggle = (id: string) => setSelected((s) => { const n = new Set(s); if (n.has(id)) n.delete(id); else n.add(id); return n; });
  return (
    <>
      <Panel title="Tela: Contatos (B3b, visão da liderança)">
        <div className="flex flex-col gap-[18px]">
          <ContactFiltersBar value={filters} onChange={setFilters} weeks={[{ id: "w7", number: 7 }, { id: "w8", number: 8 }]} hunters={[{ id: "ana", name: "Ana Ribeiro" }, { id: "bruno", name: "Bruno Lima" }]} />
          {selected.size > 0 && <BulkBar label={selectionLabel(selected.size, false, 312, 1000)} selectAll="Selecionar todos os 312 do filtro" busy={false} onSelectAll={() => toast("Todos do filtro")} onClear={() => setSelected(new Set())} onDiscard={() => toast.success("Descartados.")} onStart={() => toast.success("Cadência iniciada.")} onMarkFirst={() => toast("Marcar LinkedIn 1")} />}
          <ContactsTable items={items} steps={steps} leader selected={selected} allSelected={false} onToggle={toggle} onTogglePage={() => setSelected(new Set(items.map((i) => i.id)))} onOpen={(r) => toast(`Abrir ${r.contact.name}`)} />
          <Pager page={1} pageSize={50} total={312} onPage={(p) => toast(`Página ${p}`)} />
          <CadenceLegend />
        </div>
      </Panel>
      <Panel title="Ficha do contato (drawer, B3b)">
        <div className="flex max-w-[540px] flex-col gap-[18px]">
          <ContactForm detail={items[1]} busy={false} onSave={(p) => toast(p ? JSON.stringify(p) : "Nada mudou")} onCancel={() => toast("Cancelar")}
            companies={[{ id: "h", name: "Hospital Santa Aurora" }]} personas={[{ id: "op", name: "Owner da Operação" }, { id: "ex", name: "Patrocinador Executivo" }]} />
          <ApproachTimeline events={timelineEvents(detail, steps)} hunter="Ana Ribeiro" cycle="26.2" />
          <OtherApproaches items={detail.otherApproaches} />
        </div>
      </Panel>
    </>
  );
}
