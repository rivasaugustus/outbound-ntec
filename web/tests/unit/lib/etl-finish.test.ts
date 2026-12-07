import { describe, it, expect } from "vitest";
import { countDiffs, roundFinished, ZERO } from "../../../scripts/etl-from-old/lib/finish";
import type { StepDef, TouchFact } from "../../../src/lib/outbound/cadence";

const steps: StepDef[] = [
  { step: 1, label: "LinkedIn 1", channel: "LINKEDIN", offsetBusinessDays: 0, active: true },
  { step: 2, label: "WhatsApp 1", channel: "WHATSAPP", offsetBusinessDays: 1, active: true },
  { step: 3, label: "LinkedIn 2", channel: "LINKEDIN", offsetBusinessDays: 1, active: true },
  { step: 4, label: "WhatsApp 2", channel: "WHATSAPP", offsetBusinessDays: 1, active: true },
  { step: 5, label: "LinkedIn 3", channel: "LINKEDIN", offsetBusinessDays: 1, active: true },
];
const sent = (step: number, sentOn: string): TouchFact => ({ step, round: 1, sentOn, skipped: false });

describe("ETL finish: cadence over", () => {
  it("is over only when both tracks have nothing left", () => {
    const all = [sent(1, "2026-11-09"), sent(2, "2026-11-10"), sent(3, "2026-11-11"), sent(4, "2026-11-12"), sent(5, "2026-11-13")];
    expect(roundFinished(steps, all, "2026-11-09", false, "2026-12-07", new Set())).toBe(true);
    expect(roundFinished(steps, all.filter((t) => t.step !== 4), "2026-11-09", false, "2026-12-07", new Set())).toBe(false); // WhatsApp 2 left
  });

  it("does not wait for WhatsApp of a sem-WhatsApp contact", () => {
    const li = [sent(1, "2026-11-09"), sent(3, "2026-11-11"), sent(5, "2026-11-13")];
    expect(roundFinished(steps, li, "2026-11-09", true, "2026-12-07", new Set())).toBe(true);
  });
});

describe("ETL finish: count comparison", () => {
  it("lists only the keys whose counts differ, with each changed field", () => {
    const old = new Map([["c|a", { ...ZERO, contacts: 2, replies: 1 }], ["c|b", { ...ZERO, ats: 1 }]]);
    const now = new Map([["c|a", { ...ZERO, contacts: 2, replies: 2 }], ["c|b", { ...ZERO, ats: 1 }], ["c|x", { ...ZERO, sends: 3 }]]);
    expect(countDiffs(old, now, (k) => k)).toEqual(["c|a: replies 1 → 2", "c|x: sends 0 → 3"]);
  });
});
