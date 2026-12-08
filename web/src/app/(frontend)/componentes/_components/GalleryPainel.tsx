'use client';

import { PanelView } from "@/frontend/(user-protected)/painel/_components";
import type { FullPanel, PanelHunter } from "@/frontend/(user-protected)/painel/actions/painel";

// Painel semanal (B6a) with sample data: Wednesday of S03, 6 of 12 ATs, one ingressante without the company target.
const r = (n: number, d: number) => ({ n, d, pct: d ? Math.round((n / d) * 1000) / 10 : null });
const h = (memberId: string, name: string, o: Partial<PanelHunter>): PanelHunter => ({
  memberId, name, login: null, sector: "Saúde", cadenceSector: "Saúde", imported: 30, ats: 0, advanced: 0, share: 2.4, prospects: true, companies: 10, prospection: "ok",
  touches: 40, lateTouches: 4, onTime: r(36, 40), lateToday: 0, severity: null, replies: 6, positive: 2, ...o,
});
export const SAMPLE_PANEL: FullPanel = {
  today: "2026-12-09",
  current: true,
  weeks: [
    { id: "w1", number: 1, startsOn: "2026-11-23", endsOn: "2026-11-27" },
    { id: "w2", number: 2, startsOn: "2026-11-30", endsOn: "2026-12-04" },
    { id: "w3", number: 3, startsOn: "2026-12-07", endsOn: "2026-12-11" },
  ],
  week: { id: "w3", number: 3, startsOn: "2026-12-07", endsOn: "2026-12-11", atTarget: 12, companyTarget: 10, cycle: { id: "c", code: "26.2", name: "Ciclo 26.2" }, partial: true },
  pace: { done: 6, target: 12, missing: 6, elapsed: 2, left: 3, perDay: 2.5, neededPerDay: 2, projected: 14, signal: "ok" },
  sectors: [{ sectorId: "s1", name: "Saúde", ats: 3 }, { sectorId: "s2", name: "Logística", ats: 2 }, { sectorId: null, name: "Sem setor", ats: 1 }],
  hunters: [
    h("ana", "Ana Ribeiro", { ats: 3, advanced: 1 }),
    h("bruno", "Bruno Lima", { ats: 2, sector: "Logística", cadenceSector: "Varejo", companies: 7, prospection: "near", lateToday: 6, severity: "high", onTime: r(29, 40) }),
    h("diego", "Diego Souza", { ats: 0, companies: 4, prospection: "low", lateToday: 2, severity: "medium" }),
    h("julia", "Júlia Alves", { ats: 0, sector: null, cadenceSector: null, imported: 0, prospects: false, companies: 0, prospection: null, lateToday: 1, severity: "low" }),
  ],
  noHunter: 1,
  hunterOfWeek: { position: 1, memberId: "ana", name: "Ana Ribeiro", M: 3, C: 2, R: 2, A: 1, P: 0, noShows: 0, points: 8.3, f: 1.073, score: 8.9 },
  advanced: { count: 1, of: 6 },
  imports: { total: 96, fromPreviousLot: 84, fromThisWeek: 6, older: 2, noLot: 4 },
  lot: { weekId: "w2", number: 2, companies: 38, contacts: 96, sent: 210, replies: 21, positive: 9, ats: 3, discarded: 1, contactsPerCompany: 2.5, replyRate: r(21, 210), positiveRate: r(9, 210), contactToAt: r(3, 96) },
  resumptions: { dueThisWeek: 7, overdue: 2 },
  reconciliation: 1,
  rates: {
    byStep: [
      { step: 0, label: "Antes do 1º toque", sent: 0, replies: r(3, 0), positive: r(2, 0) },
      { step: 1, label: "Conexão", sent: 220, replies: r(26, 220), positive: r(11, 220) },
      { step: 2, label: "WhatsApp 1", sent: 140, replies: r(18, 140), positive: r(9, 140) },
    ],
    byChannel: [{ channel: "LINKEDIN", sent: 220, replies: r(26, 220), positive: r(11, 220) }, { channel: "WHATSAPP", sent: 140, replies: r(18, 140), positive: r(9, 140) }],
    byTemplate: [{ templateId: "t1", code: "IN01", version: 2, step: 1, sent: 220, replies: r(26, 220), positive: r(11, 220) }],
    unknownOrigin: 2,
  },
  conversion: {
    bySector: [
      { key: "s1", label: "Saúde", prospects: 120, positive: 14, ats: 7, allAts: 8, positiveToAt: r(7, 14), prospectToAt: r(8, 120) },
      { key: "s2", label: "Logística", prospects: 90, positive: 8, ats: 3, allAts: 3, positiveToAt: r(3, 8), prospectToAt: r(3, 90) },
    ],
    byPersona: [
      { key: "p1", label: "Dono / Sócio", prospects: 80, positive: 10, ats: 6, allAts: 6, positiveToAt: r(6, 10), prospectToAt: r(6, 80) },
      { key: "", label: "Sem persona confirmada", prospects: 130, positive: 12, ats: 4, allAts: 5, positiveToAt: r(4, 12), prospectToAt: r(5, 130) },
    ],
    prospectToAt: r(11, 210), positiveToAt: r(10, 22),
    top: { sector: { key: "s1", label: "Saúde", prospects: 120, positive: 14, ats: 7, allAts: 8, positiveToAt: r(7, 14), prospectToAt: r(8, 120), rate: r(7, 14) }, persona: null },
  },
};

export function GalleryPainel() {
  return (
    <section aria-label="Painel semanal" className="flex flex-col gap-3">
      <h2>Painel semanal</h2>
      <PanelView p={SAMPLE_PANEL} />
    </section>
  );
}
