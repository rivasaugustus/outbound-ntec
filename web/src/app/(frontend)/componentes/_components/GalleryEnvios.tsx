'use client';

import { useState } from "react";
import toast from "react-hot-toast";
import { Button } from "@/components/ui/button";
import { Panel } from "@/components/app/ui";
import { DaySummary, DoneToday, ResponseDialog, ResumeDialog, TodayQueue } from "@/frontend/(user-protected)/envios/_components";
import type { QueueItem, QueueToday, TrackStep } from "@/frontend/(user-protected)/envios/actions/envios";
import type { ManualFields } from "@/frontend/(user-protected)/envios/actions/useManualFields";

// Envios de hoje (B4a) with sample data.
const steps = [
  { step: 1, label: "LinkedIn 1", channel: "LINKEDIN" as const }, { step: 2, label: "WhatsApp 1", channel: "WHATSAPP" as const },
  { step: 3, label: "LinkedIn 2", channel: "LINKEDIN" as const },
];
const track = (next: number, late = false): TrackStep[] => steps.map((s) => ({
  step: s.step, label: s.label, late: s.step === next && late, sentOn: s.step < next ? "2026-11-24" : null,
  state: s.step < next ? "sent" : s.step === next ? "next" : "upcoming",
}));
const values = { "[FIRST NAME]": "Carla", "[NA_EMPRESA]": "no Hospital Santa Aurora", "[CARGO]": "Gerente de Operações", "[DOR_DO_SETOR]": "a fila de atendimento sem previsibilidade", "[NOME]": "Ana", "[SAUDACAO]": "Bom dia" };
const item = (id: string, name: string, step: number, o: Partial<QueueItem> = {}, c: Partial<QueueItem["contact"]> = {}): QueueItem => ({
  approachId: id, round: 1, step, label: steps[step - 1].label, channel: steps[step - 1].channel, plannedOn: "2026-11-27", late: false, track: track(step),
  contact: {
    id, name, jobTitle: "Gerente de Operações", headline: "", phone: "(11) 98765-1020", linkedinUrl: null, noWhatsapp: false,
    company: { id: "h", name: "Hospital Santa Aurora", sector: "Saúde", subsector: "Hospitais" }, persona: { id: "op", label: "Owner da Operação" }, personaConfirmed: true, ...c,
  },
  message: { templateId: "t", code: "WT01-saude", version: 2, body: "[SAUDACAO], [FIRST NAME]!\n\nVi que você atua como [CARGO] [NA_EMPRESA]. Sobre [DOR_DO_SETOR]: podemos conversar na [DIA_SUGERIDO]?", values, manual: ["[DIA_SUGERIDO]"], missing: [] },
  ...o,
});
const q: QueueToday = {
  mode: "today", date: "2026-11-27", today: "2026-11-27", steps, withMissingData: 1,
  progress: { done: 2, pending: 5, late: 1, total: 7 },
  items: [
    // only the LinkedIn track can be late (B10b)
    item("bruno", "Bruno Lopes", 1, { late: true, plannedOn: "2026-11-25", track: track(1, true) }),
    item("carla", "Carla Nunes", 2, { plannedOn: "2026-11-25", track: track(2) }),
    item("davi", "Davi Souza", 2, { message: { ...item("x", "x", 2).message!, values: { ...values, "[FIRST NAME]": "Davi", "[CARGO]": null }, missing: ["[CARGO]"] } }, { jobTitle: "" }),
    item("eva", "Eva Lima", 2, { message: null }, { phone: null }),
    item("fabio", "Fábio Prado", 2),
  ],
  doneToday: [{ touchId: "t1", approachId: "luana", name: "Luana Reis", step: 1, round: 1, isLate: false }, { touchId: "t2", approachId: "caio", name: "Caio Nogueira", step: 1, round: 2, isLate: true }],
};

export function GalleryEnvios() {
  const [manual, setManual] = useState<ManualFields["manual"]>({ carla: { "[DIA_SUGERIDO]": "segunda (30/11) às 14h ou terça (01/12) às 15h" } });
  const fields: ManualFields = {
    manual, issue: null,
    onManual: (id, v, value) => setManual((m) => ({ ...m, [id]: { ...m[id], [v]: value } })),
    suggestAgain: (id) => { const t = "quarta (02/12) às 16h ou quinta (03/12) às 14h"; setManual((m) => ({ ...m, [id]: { ...m[id], "[DIA_SUGERIDO]": t } })); return t; },
  };
  const [reply, setReply] = useState(false);
  const [resume, setResume] = useState(false);
  const say = (m: string) => () => toast(m);
  return (
    <Panel title="Envios de hoje" description="Fila do dia com a mensagem, os campos do hunter, feitos hoje, resposta e retomada.">
      <div className="flex flex-col gap-4">
        <TodayQueue q={q} busy={new Set()} sent={new Set(["fabio:1:2"])} handlers={{ onCopy: say("Copiada."), onSent: say("Enviado."), onReplied: () => setReply(true), onMore: say("Mais ações"), onFix: say("Completar dados") }} fields={fields} />
        <DoneToday done={q.doneToday} steps={steps} onUndo={(t) => toast(`Desfazer ${t.name}`)} />
        <DaySummary q={{ mode: "forecast", date: "2026-11-28", today: "2026-11-27", steps, total: 4, byStep: [{ step: 1, label: "LinkedIn 1", count: 3, late: 0 }, { step: 2, label: "WhatsApp 1", count: 1, late: 0 }] }} onToday={say("Hoje")} />
        <div className="flex gap-2">
          <Button variant="secondary" onClick={() => setReply(true)}>Abrir “Registrar resposta”</Button>
          <Button variant="secondary" onClick={() => setResume(true)}>Abrir “Retomar depois”</Button>
        </div>
      </div>
      <ResponseDialog key={String(reply)} target={reply ? { approachId: "carla", name: "Carla Nunes", role: "Gerente de Operações", track: track(2) } : null} today="2026-11-27"
        onOpenChange={setReply} onSave={async (k, d, s) => { toast(`${k} ${d} passo ${s}`); }} />
      <ResumeDialog key={`r${resume}`} target={resume ? { name: "Carla Nunes" } : null} today="2026-11-27" onOpenChange={setResume} onSave={async (d) => { toast(`Retomar em ${d}`); }} />
    </Panel>
  );
}
