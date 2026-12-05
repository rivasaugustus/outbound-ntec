import { describe, it, expect } from "vitest";
import { addBusinessDays, dayProgress, dueOn, planRound, type StepDef, type TouchFact } from "@/lib/outbound/cadence";

// Cases ported from the old app (siteProspec-o src/lib/cadencia.test.ts, fila.test.ts). Its
// cumulative offsets 0,1,2,3,4 are the per-step offsets 0,1,1,1,1 here (seed).
const steps: StepDef[] = [
  { step: 1, label: "LinkedIn 1", channel: "LINKEDIN", offsetBusinessDays: 0, active: true },
  { step: 2, label: "WhatsApp 1", channel: "WHATSAPP", offsetBusinessDays: 1, active: true },
  { step: 3, label: "LinkedIn 2", channel: "LINKEDIN", offsetBusinessDays: 1, active: true },
  { step: 4, label: "WhatsApp 2", channel: "WHATSAPP", offsetBusinessDays: 1, active: true },
  { step: 5, label: "LinkedIn 3", channel: "LINKEDIN", offsetBusinessDays: 1, active: true },
];
const sent = (step: number, sentOn: string, round = 1): TouchFact => ({ step, round, sentOn, skipped: false });
const plan = (touches: TouchFact[], o: Partial<Parameters<typeof planRound>[0]> = {}) =>
  planRound({ steps, touches, round: 1, roundStart: "2026-10-09", noWhatsapp: false, today: "2026-10-09", ...o });
const dates = (p: ReturnType<typeof planRound>) => p.steps.map((s) => s.plannedOn);

describe("business days", () => {
  it("Saturday counts from itself; 0 rolls to Monday", () => {
    expect(addBusinessDays("2026-10-10", 1)).toBe("2026-10-12");
    expect(addBusinessDays("2026-10-10", 0)).toBe("2026-10-12");
  });
  it("skips holidays", () => {
    expect(addBusinessDays("2026-10-09", 1, new Set(["2026-10-12"]))).toBe("2026-10-13");
  });
});

describe("planned dates (chained by the real send day)", () => {
  it("sent on Friday: next step on Monday", () => {
    expect(dates(plan([sent(1, "2026-10-09")]))).toEqual(["2026-10-09", "2026-10-12", "2026-10-13", "2026-10-14", "2026-10-15"]);
  });
  it("a late send in the middle moves the next ones along", () => {
    const p = plan([sent(1, "2026-10-09"), sent(2, "2026-10-14")]);
    expect(dates(p).slice(2)).toEqual(["2026-10-15", "2026-10-16", "2026-10-19"]);
  });
  it("holiday: Friday 09/10 → WhatsApp 1 on Tuesday 13/10; LinkedIn 1 on a holiday moves to the next business day", () => {
    const hol = new Set(["2026-10-12"]);
    expect(dates(plan([sent(1, "2026-10-09")], { holidays: hol })).slice(1, 3)).toEqual(["2026-10-13", "2026-10-14"]);
    expect(plan([], { roundStart: "2026-10-12", holidays: hol }).steps[0].plannedOn).toBe("2026-10-13");
  });
  it("inactive steps drop out of the chain", () => {
    const p = planRound({ steps: steps.map((s) => (s.step === 2 ? { ...s, active: false } : s)), touches: [sent(1, "2026-10-09")], round: 1, roundStart: "2026-10-09", noWhatsapp: false, today: "2026-10-09" });
    expect(p.steps.map((s) => [s.step, s.plannedOn])).toEqual([[1, "2026-10-09"], [3, "2026-10-12"], [4, "2026-10-13"], [5, "2026-10-14"]]);
  });
  it("only the current round's touches count", () => {
    expect(plan([sent(1, "2026-10-09", 2)]).next?.step).toBe(1);
  });
});

describe("next touch and lateness", () => {
  it("only the first open step is next; later ones are upcoming", () => {
    const p = plan([sent(1, "2026-10-09")], { today: "2026-10-12" });
    expect(p.steps.map((s) => s.state)).toEqual(["sent", "next", "upcoming", "upcoming", "upcoming"]);
    expect(p.next).toMatchObject({ step: 2, plannedOn: "2026-10-12", late: false });
  });
  it("late = past its own chained date; the send after it is 'cumprido (atrasado)', the following one is on time", () => {
    // WhatsApp 1 planned 12/10, sent 14/10 → late. LinkedIn 2 planned 15/10 and sent then → on time (andam junto).
    const p = plan([sent(1, "2026-10-09"), sent(2, "2026-10-14"), sent(3, "2026-10-15")], { today: "2026-10-15" });
    expect(p.steps.slice(1, 3).map((s) => s.late)).toEqual([true, false]);
    expect(plan([sent(1, "2026-10-09")], { today: "2026-10-13" }).next?.late).toBe(true);
  });
  it("sending early pulls the next one earlier", () => {
    // LinkedIn 1 planned 09/10 sent 07/10 (early) → WhatsApp 1 on 08/10.
    expect(plan([sent(1, "2026-10-07")]).next?.plannedOn).toBe("2026-10-08");
  });
});

describe("sem WhatsApp and skips", () => {
  it("WhatsApp steps don't apply; the next LinkedIn waits for the previous one", () => {
    const p = plan([sent(1, "2026-10-09")], { noWhatsapp: true, today: "2026-10-12" });
    expect(p.steps.map((s) => s.state)).toEqual(["sent", "not_applicable", "next", "not_applicable", "upcoming"]);
    // chain passes through WhatsApp 1's planned date (12/10) → LinkedIn 2 on 13/10
    expect(p.next).toMatchObject({ step: 3, plannedOn: "2026-10-13" });
  });
  it("finishes without the WhatsApp steps", () => {
    const p = plan([sent(1, "2026-10-09"), sent(3, "2026-10-13"), sent(5, "2026-10-15")], { noWhatsapp: true });
    expect(p.finished).toBe(true);
    expect(p.next).toBeNull();
  });
  it("an explicit skip chains from the day it was recorded", () => {
    const p = plan([sent(1, "2026-10-09"), { step: 2, round: 1, sentOn: null, skipped: true, skippedOn: "2026-10-14" }]);
    expect(p.steps[1].state).toBe("skipped");
    expect(p.next).toMatchObject({ step: 3, plannedOn: "2026-10-15" });
  });
});

describe("queue of the day", () => {
  const e = (name: string, plannedOn: string, late: boolean) => ({ item: name, next: { step: 1, label: "", channel: "LINKEDIN" as const, plannedOn, late } });
  it("due on or before the date; late first, then by planned date, then name", () => {
    const q = dueOn([e("Caio", "2026-10-09", false), e("Bia", "2026-10-07", true), e("Ana", "2026-10-09", false), e("Davi", "2026-10-12", false)], "2026-10-09", (n) => n);
    expect(q.map((x) => x.item)).toEqual(["Bia", "Ana", "Caio"]);
  });
  it("progress: done + pending, late counted once each", () => {
    expect(dayProgress(4, [e("a", "x", true).next, e("b", "x", false).next])).toEqual({ done: 4, pending: 2, late: 1, total: 6 });
    expect(dayProgress(0, [])).toEqual({ done: 0, pending: 0, late: 0, total: 0 });
  });
});
