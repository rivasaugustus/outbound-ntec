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
  it("a late send moves only its own track along (B10b)", () => {
    // WhatsApp 1 planned 12/10, sent 14/10: WhatsApp 2 moves to 16/10; LinkedIn 2 and 3 keep 13/10 and 15/10
    const p = plan([sent(1, "2026-10-09"), sent(2, "2026-10-14")]);
    expect(dates(p).slice(2)).toEqual(["2026-10-13", "2026-10-16", "2026-10-15"]);
    // a late LinkedIn 2 (sent 15/10) moves LinkedIn 3, not WhatsApp 2
    const q = plan([sent(1, "2026-10-09"), sent(2, "2026-10-12"), sent(3, "2026-10-15")]);
    expect(dates(q).slice(3)).toEqual(["2026-10-14", "2026-10-19"]);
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
  it("each track has its first open step next; later ones are upcoming", () => {
    const p = plan([sent(1, "2026-10-09")], { today: "2026-10-12" });
    expect(p.steps.map((s) => s.state)).toEqual(["sent", "next", "next", "upcoming", "upcoming"]);
    // `next` = the main track's; `nexts` = one per track, main first
    expect(p.next).toMatchObject({ step: 3, plannedOn: "2026-10-13", late: false });
    expect(p.nexts.map((n) => [n.step, n.plannedOn])).toEqual([[3, "2026-10-13"], [2, "2026-10-12"]]);
  });
  it("WhatsApp 1 waits for LinkedIn 1", () => {
    const p = plan([], { today: "2026-10-20" });
    expect(p.steps.map((s) => s.state)).toEqual(["next", "upcoming", "upcoming", "upcoming", "upcoming"]);
    expect(p.nexts.map((n) => n.step)).toEqual([1]);
  });
  it("the round finishes only when both tracks are done", () => {
    const linkedinDone = plan([sent(1, "2026-10-09"), sent(3, "2026-10-13"), sent(5, "2026-10-15")]);
    expect(linkedinDone.finished).toBe(false);
    expect(linkedinDone.next).toMatchObject({ step: 2 });
    expect(plan([sent(1, "2026-10-09"), sent(2, "2026-10-12"), sent(3, "2026-10-13"), sent(4, "2026-10-14"), sent(5, "2026-10-15")]).finished).toBe(true);
  });
  it("late = past its own chained date, main track only; the send after it is on time", () => {
    // LinkedIn 2 planned 13/10, sent 15/10 → late; LinkedIn 3 planned 19/10 and sent then → on time
    const p = plan([sent(1, "2026-10-09"), sent(3, "2026-10-15"), sent(5, "2026-10-19")], { today: "2026-10-19" });
    expect(p.steps.filter((s) => s.channel === "LINKEDIN").map((s) => s.late)).toEqual([false, true, false]);
    expect(plan([sent(1, "2026-10-09")], { today: "2026-10-14" }).next).toMatchObject({ step: 3, late: true });
  });
  it("a WhatsApp touch is never late, open or sent (B10b)", () => {
    const p = plan([sent(1, "2026-10-09"), sent(2, "2026-10-20")], { today: "2026-10-30" });
    expect(p.steps[1]).toMatchObject({ state: "sent", late: false });
    expect(p.nexts.find((n) => n.step === 4)).toMatchObject({ late: false });
    expect(plan([sent(1, "2026-10-09")], { today: "2026-10-30" }).nexts.find((n) => n.step === 2)).toMatchObject({ late: false });
  });
  it("sending early pulls the next one earlier", () => {
    // LinkedIn 1 planned 09/10 sent 07/10 (early) → WhatsApp 1 on 08/10, LinkedIn 2 on 09/10.
    const p = plan([sent(1, "2026-10-07")]);
    expect(p.nexts.map((n) => [n.step, n.plannedOn])).toEqual([[3, "2026-10-09"], [2, "2026-10-08"]]);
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
  it("an explicit skip chains its track from the day it was recorded", () => {
    const p = plan([sent(1, "2026-10-09"), { step: 2, round: 1, sentOn: null, skipped: true, skippedOn: "2026-10-14" }]);
    expect(p.steps[1].state).toBe("skipped");
    expect(p.nexts.map((n) => [n.step, n.plannedOn])).toEqual([[3, "2026-10-13"], [4, "2026-10-16"]]);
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

describe("call step (Ligação C1, user decision 2026-12-13)", () => {
  // the doc's week: L1 Mon, W1 Tue, L2 Wed, C1 Thu morning, W2 Thu, L3 Fri
  const withCall: StepDef[] = [
    { step: 1, label: "LinkedIn 1", channel: "LINKEDIN", offsetBusinessDays: 0, active: true },
    { step: 2, label: "WhatsApp 1", channel: "WHATSAPP", offsetBusinessDays: 1, active: true },
    { step: 3, label: "LinkedIn 2", channel: "LINKEDIN", offsetBusinessDays: 1, active: true },
    { step: 4, label: "Ligação 1", channel: "CALL", offsetBusinessDays: 1, active: true },
    { step: 5, label: "WhatsApp 2", channel: "WHATSAPP", offsetBusinessDays: 0, active: true },
    { step: 6, label: "LinkedIn 3", channel: "LINKEDIN", offsetBusinessDays: 1, active: true },
  ];
  const week = [sent(1, "2026-12-07"), sent(2, "2026-12-08"), sent(3, "2026-12-09")];
  const callPlan = (touches: TouchFact[], o: Partial<Parameters<typeof planRound>[0]> = {}) =>
    planRound({ steps: withCall, touches, round: 1, roundStart: "2026-12-07", noWhatsapp: false, today: "2026-12-10", ...o });

  it("with a phone: the call is due Thursday with WhatsApp 2, and LinkedIn 3 (Friday) waits for it", () => {
    const p = callPlan(week, { noPhone: false });
    expect(p.steps.map((s) => s.plannedOn)).toEqual(["2026-12-07", "2026-12-08", "2026-12-09", "2026-12-10", "2026-12-10", "2026-12-11"]);
    expect(p.nexts.map((n) => n.step)).toEqual([4, 5]);
    expect(p.steps[5].state).toBe("upcoming");
  });
  it("a call not made on its day is late (main track)", () => {
    expect(callPlan(week, { noPhone: false, today: "2026-12-11" }).next).toMatchObject({ step: 4, late: true });
  });
  it("without a phone the call doesn't apply: LinkedIn 3 keeps its Friday", () => {
    const p = callPlan(week, { noPhone: true, today: "2026-12-11" });
    expect(p.steps[3].state).toBe("not_applicable");
    expect(p.next).toMatchObject({ step: 6, plannedOn: "2026-12-11", late: false });
  });
  it("\"sem WhatsApp\" also skips the call", () => {
    const p = callPlan(week, { noPhone: false, noWhatsapp: true });
    expect(p.steps.map((s) => s.state)).toEqual(["sent", "sent", "sent", "not_applicable", "not_applicable", "next"]);
  });
  it("noPhone left out = the call applies (callers that don't know the phone)", () => {
    expect(callPlan(week).steps[3].state).toBe("next");
  });
  it("finishes without the call when there is no phone", () => {
    expect(callPlan([...week, sent(5, "2026-12-10"), sent(6, "2026-12-11")], { noPhone: true }).finished).toBe(true);
  });
});

