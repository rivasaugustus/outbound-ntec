'use client';

import toast from "react-hot-toast";
import { Panel } from "@/components/app/ui";
import { ResumptionCard } from "@/frontend/(user-protected)/retomadas/_components";
import type { DueResumption } from "@/frontend/(user-protected)/retomadas/actions/resumptions";
import { QueueBoard } from "@/frontend/(user-protected)/envios/_components";
import type { QueueItem, QueueToday } from "@/frontend/(user-protected)/envios/actions/envios";

// Retomadas + the Envios "Quadro" view (B4b) with sample data.
const r = (id: string, name: string, lateDays: number, o: Partial<DueResumption> = {}): DueResumption => ({
  id, resumeOn: lateDays ? "2026-11-24" : "2026-11-27", reason: null, scheduledAt: "2026-11-10T12:00:00.000Z", lateDays, approachId: `a-${id}`, round: 1, finished: false,
  lastTouch: { step: 2, round: 1, label: "WhatsApp 1", sentOn: "2026-11-10" },
  contact: { id, name, jobTitle: "Coordenadora Pedagógica", headline: "", phone: null, company: { id: "e", name: "Colégio Horizonte", sector: "Educação", subsector: null }, persona: { id: "p", label: "Owner do Processo" }, personaConfirmed: false },
  ...o,
});
const steps = [{ step: 1, label: "LinkedIn 1", channel: "LINKEDIN" as const }, { step: 2, label: "WhatsApp 1", channel: "WHATSAPP" as const }];
const item = (id: string, name: string, step: number, o: Partial<QueueItem> = {}): QueueItem => ({
  approachId: id, round: 1, step, label: steps[step - 1].label, channel: steps[step - 1].channel, plannedOn: "2026-11-27", late: false,
  track: steps.map((s) => ({ step: s.step, label: s.label, late: false, sentOn: s.step < step ? "2026-11-24" : null, state: s.step < step ? "sent" : s.step === step ? "next" : "upcoming" })),
  contact: { id, name, jobTitle: "Diretor de TI", headline: "", phone: "11987651020", linkedinUrl: null, noWhatsapp: false, company: { id: "c", name: "Acme", sector: "Indústria", subsector: null }, persona: null, personaConfirmed: false },
  message: { templateId: "t", code: "IN01", version: 1, body: "Oi [FIRST NAME]", values: { "[FIRST NAME]": name }, manual: [], missing: [] },
  ...o,
});
const q: QueueToday = {
  mode: "today", date: "2026-11-27", today: "2026-11-27", steps, withMissingData: 1, progress: { done: 0, pending: 3, late: 1, total: 3 }, doneToday: [],
  items: [item("rafa", "Rafael Duarte", 2, { late: true, round: 2 }), item("pat", "Patrícia Gomes", 1), item("lu", "Lucas Ferreira", 1, { message: { templateId: "t", code: "IN01", version: 1, body: "[CARGO]", values: {}, manual: [], missing: ["[CARGO]"] } })],
};

export function GalleryRetomadas() {
  const say = (m: string) => () => toast(m);
  return (
    <Panel title="Retomadas e Quadro" description="Retomadas do dia (recomeçar, trocar a data, encerrar) e o Quadro de Envios de hoje.">
      <div className="flex flex-col gap-3.5">
        <ResumptionCard r={r("sofia", "Sofia Martins", 0, { reason: "Pediu para falar depois das férias." })} busy={false} onRestart={say("Recomeçar")} onReschedule={say("Trocar a data")} onClose={say("Encerrar")} onOpen={say("Ficha")} />
        <ResumptionCard r={r("renato", "Renato Alves", 3, { finished: true, round: 1 })} busy={false} onRestart={say("Recomeçar")} onReschedule={say("Trocar a data")} onClose={say("Encerrar")} onOpen={say("Ficha")} />
        <QueueBoard q={q} busy={new Set()} sent={new Set(["pat"])} handlers={{ onSent: say("Enviado"), onFix: say("Editar dados") }} manual={{}} />
      </div>
    </Panel>
  );
}
