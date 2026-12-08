'use client';

import { HuntersView, LotsView, TeamView } from "@/frontend/(user-protected)/evolucao/_components";
import type { Evolution, EvoWeek, LotNumbers } from "@/frontend/(user-protected)/evolucao/actions/evolucao";

// Evolução (B6b) with sample data: S01–S05, S05 partial, target raised in S03, one ingressante.
const r = (n: number, d: number) => ({ n, d, pct: d ? Math.round((n / d) * 1000) / 10 : null });
const w = (number: number, ats: number, atTarget: number, o: Partial<EvoWeek> = {}): EvoWeek => ({
  weekId: `w${number}`, number, startsOn: "", endsOn: "", partial: false, ats, atTarget, targetMet: ats >= atTarget,
  companiesPerHunter: 9, companyTarget: 10, touches: 300, onTime: r(270, 300), lateOpen: 8, replyRate: r(30, 300), positiveToAt: r(5, 12), advanced: 1, ...o,
});
const weeks = [w(1, 7, 8), w(2, 9, 8, { onTime: r(255, 300), lateOpen: 12 }), w(3, 12, 12, { advanced: 3 }), w(4, 10, 12, { companiesPerHunter: 8.5 }), w(5, 6, 12, { partial: true, targetMet: null, onTime: r(150, 180), touches: 180, replyRate: r(16, 180) })];
const lot = (companies: number, contacts: number, sent: number, replies: number, positive: number, ats: number): LotNumbers => ({
  companies, contacts, sent, replies, positive, ats, discarded: 0,
  contactsPerCompany: companies ? Math.round((contacts / companies) * 10) / 10 : null, replyRate: r(replies, sent), positiveRate: r(positive, sent), contactToAt: r(ats, contacts),
});
// lots: S04 still filling (its contacts entered this week), S05 just prospected
const lots = [lot(20, 70, 230, 23, 9, 4), lot(19, 64, 210, 19, 7, 3), lot(21, 75, 180, 14, 5, 2), lot(20, 58, 60, 3, 1, 0), lot(9, 0, 0, 0, 0, 0)]
  .map((l, i) => ({ ...l, weekId: `w${i + 1}`, number: i + 1, hunters: [{ memberId: "ana", name: "Ana Ribeiro", ...lot(Math.min(10, l.companies), Math.min(38, l.contacts), Math.min(120, l.sent), Math.min(13, l.replies), Math.min(5, l.positive), Math.min(3, l.ats)) }, { memberId: "bruno", name: "Bruno Lima", ...lot(Math.max(0, l.companies - 10), Math.max(0, l.contacts - 38), Math.max(0, l.sent - 120), 0, 0, 0) }] }));
export const SAMPLE_EVOLUTION: Evolution & { summary: NonNullable<Evolution["summary"]> } = {
  today: "2026-12-09", cycle: { id: "c", code: "26.2", name: "Ciclo 26.2" },
  summary: { ats: 44, perWeek: 8.8, best: { number: 3, ats: 12 }, targetMet: 2, closedWithTarget: 4 },
  weeks, lots,
  hunters: [
    { memberId: "ana", name: "Ana Ribeiro", login: null, prospects: true, ats: [2, 3, 4, 3, 2], companies: [10, 10, 11, 10, 6], onTime: [95, 92, 96, 94, 90] },
    { memberId: "bruno", name: "Bruno Lima", login: null, prospects: true, ats: [1, 2, 3, 2, 1], companies: [8, 9, 7, 7, 3], onTime: [88, 80, 76, 71, 70] },
    { memberId: "julia", name: "Júlia Alves", login: null, prospects: false, ats: [0, 1, 0, 1, 0], companies: [0, 0, 0, 0, 0], onTime: [null, 90, 85, 88, 92] },
  ],
};

export function GalleryEvolucao() {
  return (
    <section aria-label="Evolução" className="flex flex-col gap-3">
      <h2>Evolução</h2>
      <TeamView data={SAMPLE_EVOLUTION} />
      <HuntersView data={SAMPLE_EVOLUTION} />
      <LotsView data={SAMPLE_EVOLUTION} />
    </section>
  );
}
