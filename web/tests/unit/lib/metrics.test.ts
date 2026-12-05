import { describe, it, expect } from "vitest";
import { advanced, businessDaysBetween, lateOpenAt, mean, weekIndexOf, hunterShare, lateSeverity, prospectionSignal, rate, replyRates, topConverter, weekPace } from "@/lib/outbound/metrics";

const NONE = new Set<string>();
// week Mon 07/12/2026 → Fri 11/12/2026
const W = { startsOn: "2026-12-07", endsOn: "2026-12-11", holidays: NONE };

describe("rate and business days", () => {
  it("rate: one decimal, null without a denominator", () => {
    expect(rate(1, 3)).toEqual({ n: 1, d: 3, pct: 33.3 });
    expect(rate(0, 0).pct).toBeNull();
  });
  it("counts business days, skipping weekends and holidays", () => {
    expect(businessDaysBetween("2026-12-07", "2026-12-13", NONE)).toBe(5);
    expect(businessDaysBetween("2026-12-07", "2026-12-11", new Set(["2026-12-08"]))).toBe(4);
    expect(businessDaysBetween("2026-12-11", "2026-12-07", NONE)).toBe(0);
  });
});

describe("weekPace (Q3)", () => {
  it("Wednesday with 6 of 12: 3/day over 2 days → projects 15, ok; today counts as ahead", () => {
    const p = weekPace({ ...W, done: 6, target: 12, today: "2026-12-09" });
    expect(p).toMatchObject({ elapsed: 2, left: 3, perDay: 3, projected: 15, missing: 6, neededPerDay: 2, signal: "ok" });
  });
  it("today's bookings count in the total, not in the rhythm (Tue: 1 Monday + 3 today)", () => {
    const p = weekPace({ ...W, done: 4, doneBeforeToday: 1, target: 12, today: "2026-12-08" });
    expect(p).toMatchObject({ perDay: 1, projected: 8, signal: "low" }); // 4 + 1/day × 4 left
  });
  it("near from 70% of the target, low below", () => {
    expect(weekPace({ ...W, done: 2, target: 12, today: "2026-12-09" }).signal).toBe("low"); // 1/day → 5
    expect(weekPace({ ...W, done: 6, target: 12, today: "2026-12-10" }).signal).toBe("near"); // 2/day × 2 left → 10
  });
  it("first day with nothing: no rhythm, no signal; target met wins at once", () => {
    expect(weekPace({ ...W, done: 0, target: 12, today: "2026-12-07" })).toMatchObject({ elapsed: 0, perDay: null, signal: null, left: 5 });
    expect(weekPace({ ...W, done: 12, target: 12, today: "2026-12-07" }).signal).toBe("ok");
  });
  it("week over: nothing left; no target → no signal", () => {
    const p = weekPace({ ...W, done: 9, target: 12, today: "2026-12-14" });
    expect(p).toMatchObject({ elapsed: 5, left: 0, neededPerDay: null, projected: 9, signal: "near" });
    expect(weekPace({ ...W, done: 9, target: null, today: "2026-12-09" })).toMatchObject({ signal: null, missing: null });
  });
});

describe("hunters", () => {
  it("share of the team goal is a reference only", () => {
    expect(hunterShare(12, 5)).toBe(2.4);
    expect(hunterShare(null, 5)).toBeNull();
    expect(hunterShare(12, 0)).toBeNull();
  });
  it("prospection and late severity", () => {
    expect([prospectionSignal(10, 10), prospectionSignal(7, 10), prospectionSignal(6, 10), prospectionSignal(3, null)]).toEqual(["ok", "near", "low", null]);
    expect([lateSeverity(0), lateSeverity(1), lateSeverity(2), lateSeverity(5)]).toEqual([null, "low", "medium", "high"]);
  });
});

describe("advanced (Q10, ported from dashRitmo.avancou)", () => {
  const ADV = new Set([33, 34, 35, 36]);
  const cards = new Map([
    [1, { status: "OPEN", stageIds: [108, 31, 33] }],
    [2, { status: "WON", stageIds: [108] }],
    [3, { status: "OPEN", stageIds: [108, 31] }],
  ]);
  it("card history decides: reached an advance stage or won", () => {
    expect(advanced({ pipedriveDealId: 1, pipedriveStageId: 108 }, cards, ADV)).toBe(true);
    expect(advanced({ pipedriveDealId: 2, pipedriveStageId: 108 }, cards, ADV)).toBe(true);
    // the card says no even if the AT's own stage is stale
    expect(advanced({ pipedriveDealId: 3, pipedriveStageId: 34 }, cards, ADV)).toBe(false);
  });
  it("no mirrored card: the AT's stage decides", () => {
    expect(advanced({ pipedriveDealId: 9, pipedriveStageId: 34 }, cards, ADV)).toBe(true);
    expect(advanced({ pipedriveDealId: null, pipedriveStageId: null }, cards, ADV)).toBe(false);
  });
});

describe("conversion and reply rates (Q4, Q8)", () => {
  it("best positive → AT rate with enough replies; ties go to more ATs", () => {
    const rows = [
      { key: "a", label: "Saúde", positive: 10, ats: 5 },
      { key: "b", label: "Varejo", positive: 2, ats: 2 }, // too few replies
      { key: "c", label: "Indústria", positive: 4, ats: 2 },
    ];
    expect(topConverter(rows)).toMatchObject({ key: "a", rate: { pct: 50 } });
    expect(topConverter(rows, 20)).toBeNull();
  });
  it("reply rates over touches sent", () => {
    expect(replyRates({ sent: 40, replies: 6, positive: 2 })).toEqual({ sent: 40, replies: { n: 6, d: 40, pct: 15 }, positive: { n: 2, d: 40, pct: 5 } });
  });
});

describe("Evolução helpers (A5b)", () => {
  const weeks = [{ startsOn: "2026-12-07", endsOn: "2026-12-11" }, { startsOn: "2026-12-14", endsOn: "2026-12-18" }];
  it("week of a day; weekends between weeks are outside", () => {
    expect([weekIndexOf(weeks, "2026-12-07"), weekIndexOf(weeks, "2026-12-11"), weekIndexOf(weeks, "2026-12-12"), weekIndexOf(weeks, "2026-12-16"), weekIndexOf(weeks, "2026-12-30")]).toEqual([0, 0, -1, 1, -1]);
  });
  it("late open at the end of a week: planned by then, sent after", () => {
    const late = [{ plannedOn: "2026-12-10", sentOn: "2026-12-14" }, { plannedOn: "2026-12-09", sentOn: "2026-12-10" }, { plannedOn: "2026-12-15", sentOn: "2026-12-21" }];
    expect([lateOpenAt("2026-12-11", late), lateOpenAt("2026-12-18", late)]).toEqual([1, 1]);
  });
  it("mean with one decimal", () => {
    expect([mean(17, 2), mean(10, 3), mean(5, 0)]).toEqual([8.5, 3.3, null]);
  });
});
