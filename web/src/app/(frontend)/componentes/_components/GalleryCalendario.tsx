'use client';

import { CalendarView } from "@/frontend/(user-protected)/calendario/_components";
import type { Availability } from "@/frontend/(user-protected)/calendario/actions/calendario";
import { slotsText } from "@/lib/outbound/slots";

// Calendário (B7) with sample data: today = Tuesday 15/12, 25/12 is a holiday; Ana (hunter) crossed
// with the CNs Lia and Caio; Rita hasn't granted her calendar yet (counts as busy).
const FREE: Record<string, Record<number, string[]>> = {
  "2026-12-15": { 14: ["lia"], 15: ["lia", "caio"], 16: ["caio"] },
  "2026-12-16": { 9: ["lia"], 10: ["lia", "caio"] },
  "2026-12-17": {},
  "2026-12-18": { 11: ["caio"] },
  "2026-12-21": { 8: ["lia"], 9: ["lia"], 14: ["caio"] },
  "2026-12-22": { 10: ["lia", "caio"] },
  "2026-12-23": {},
  "2026-12-24": { 9: ["caio"] },
  "2026-12-28": { 15: ["lia"], 16: ["lia"] },
  "2026-12-29": { 10: ["caio"] },
};
const days = Object.entries(FREE).map(([ymd, hours]) => ({
  ymd,
  slots: Object.entries(hours).map(([h, cns]) => ({ start: `${ymd}T${String(+h + 3).padStart(2, "0")}:00:00.000Z`, hour: +h, cns })),
}));

export const SAMPLE_AVAILABILITY: Availability = {
  today: "2026-12-15", timezone: "America/Sao_Paulo", from: "2026-12-15", to: "2026-12-29",
  hunter: { memberId: "ana", name: "Ana Ribeiro", calendar: true },
  cns: [
    { memberId: "caio", name: "Caio Prado", calendar: true },
    { memberId: "lia", name: "Lia Moura", calendar: true },
    { memberId: "rita", name: "Rita Gomes", calendar: false },
  ],
  days,
  text: slotsText(days.map((d) => ({ ymd: d.ymd, hours: d.slots.map((s) => s.hour) }))),
};

export function GalleryCalendario() {
  return (
    <section aria-label="Calendário" className="flex flex-col gap-3">
      <h2>Calendário</h2>
      <CalendarView a={SAMPLE_AVAILABILITY} own onCopy={() => {}} />
      <div aria-label="Calendário sem agenda" className="flex flex-col gap-3">
        <CalendarView a={{ ...SAMPLE_AVAILABILITY, hunter: { ...SAMPLE_AVAILABILITY.hunter, calendar: false }, days: [], text: "" }} own onCopy={() => {}} />
      </div>
    </section>
  );
}
