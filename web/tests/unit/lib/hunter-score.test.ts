import { describe, it, expect } from "vitest";
import { agendaSlots, cycleStandings, DEFAULT_HUNTER_SCORE, fmtF, fmtRate, fmtScore, funnelEntries, hunterScoreConfig, rankHunters, scoreOf } from "@/lib/outbound/hunter-score";

// Spec §7 (tolerance 0.05 on the Nota)
const CASES = {
  A: { M: 7, C: 8, R: 6, A: 1, P: 0, points: 17.1, rate: 0.773, f: 0.943, score: 16.1 },
  B: { M: 2, C: 2, R: 2, A: 0, P: 0, points: 4.4, rate: 0.88, f: 1.073, score: 4.7 },
  C: { M: 4, C: 5, R: 5, A: 2, P: 1, points: 23.1, rate: 0.92, f: 1.122, score: 25.9 },
  D: { M: 6, C: 6, R: 3, A: 1, P: 0, points: 12.5, rate: 0.628, f: 0.766, score: 9.6 },
  "A sem no-show": { M: 7, C: 8, R: 8, A: 1, P: 0, points: 19.5, rate: 0.94, f: 1.146, score: 22.4 },
};
const counts = ({ M, C, R, A, P }: (typeof CASES)["A"]) => ({ M, C, R, A, P });

describe("scoreOf (spec test cases)", () => {
  it.each(Object.entries(CASES))("%s", (_n, c) => {
    const s = scoreOf(counts(c));
    expect(s.points).toBeCloseTo(c.points, 1);
    expect(s.smoothedRate).toBeCloseTo(c.rate, 3);
    expect(s.f).toBeCloseTo(c.f, 3);
    expect(Math.abs(s.score - c.score)).toBeLessThanOrEqual(0.05);
  });
  it("F limits table; C = 0 → F = 1", () => {
    const f = (C: number, R: number) => +scoreOf({ M: 0, C, R, A: 0, P: 0 }).f.toFixed(3);
    expect([f(0, 0), f(1, 1), f(1, 0), f(2, 2), f(2, 0), f(4, 4), f(4, 0), f(8, 8), f(8, 0)]).toEqual([1, 1.044, 0.8, 1.073, 0.667, 1.11, 0.5, 1.146, 0.333]);
    expect(scoreOf({ M: 3, C: 0, R: 0, A: 0, P: 0 })).toMatchObject({ f: 1, rawRate: null, score: 3 });
  });
  it("CAP_P = 2 with P = 3 uses P = 2", () => {
    const capped = scoreOf({ M: 0, C: 0, R: 0, A: 0, P: 3 }, { ...DEFAULT_HUNTER_SCORE, capP: 2 });
    expect(capped.points).toBeCloseTo(14.6, 5);
    expect(capped.P).toBe(3); // shown as is
  });
});

describe("rankHunters", () => {
  it("C > A > D > B; no-event hunters left out", () => {
    const rows = [...(["A", "B", "C", "D"] as const).map((id) => ({ id, ...counts(CASES[id]) })), { id: "E", M: 0, C: 0, R: 0, A: 0, P: 0 }];
    expect(rankHunters(rows).map((r) => r.id)).toEqual(["C", "A", "D", "B"]);
  });
  it("ties: more A+P, then fewer no-shows, then more M", () => {
    const cfg = { ...DEFAULT_HUNTER_SCORE, wM: 0, wR: 0, wA: 0, wP: 0 };
    const z = { M: 0, C: 0, R: 0, A: 0, P: 0 };
    const rows = [{ id: "m", ...z, M: 5 }, { id: "ap", ...z, M: 1, A: 1 }, { id: "ns", ...z, M: 1, C: 4, R: 2 }, { id: "ok", ...z, M: 1, C: 4, R: 4 }];
    // with zero weights every Nota is 0
    expect(rankHunters(rows, cfg).map((r) => r.id)).toEqual(["ap", "m", "ok", "ns"]);
  });
});

describe("agendaSlots (C, R)", () => {
  const t = (s: string) => new Date(`2026-12-${s}:00.000Z`);
  const ev = (type: string, at: string, to?: string) => ({ type, occurredAt: t(at), newScheduledFor: to ? t(to) : null });
  it("reschedule with notice moves the slot (old week loses it)", () => {
    expect(agendaSlots([ev("BOOKED", "01T12:00", "08T13:00"), ev("RESCHEDULED", "07T12:00", "15T13:00"), ev("DONE", "15T14:00")], null))
      .toEqual([{ time: t("15T13:00"), outcome: "done" }]);
  });
  it("no-show then a new date = no-show in the old week + another slot", () => {
    expect(agendaSlots([ev("BOOKED", "01T12:00", "08T13:00"), ev("NO_SHOW", "08T14:00"), ev("RESCHEDULED", "09T12:00", "16T13:00")], null))
      .toEqual([{ time: t("08T13:00"), outcome: "no_show" }, { time: t("16T13:00"), outcome: "pending" }]);
    // rescheduled after the time without a no-show registered: same reading
    expect(agendaSlots([ev("BOOKED", "01T12:00", "08T13:00"), ev("RESCHEDULED", "08T15:00", "16T13:00")], null).map((s) => s.outcome)).toEqual(["no_show", "pending"]);
  });
  it("canceled before the time leaves C; after the time is a no-show", () => {
    expect(agendaSlots([ev("BOOKED", "01T12:00", "08T13:00"), ev("CANCELED", "07T12:00")], null)).toEqual([]);
    expect(agendaSlots([ev("BOOKED", "01T12:00", "08T13:00"), ev("CANCELED", "08T13:30")], null)).toEqual([{ time: t("08T13:00"), outcome: "no_show" }]);
  });
  it("no outcome: pending, unless the card already passed the diagnostic (skipped step counts as done)", () => {
    const evs = [ev("BOOKED", "01T12:00", "08T13:00")];
    expect(agendaSlots(evs, null)).toEqual([{ time: t("08T13:00"), outcome: "pending" }]);
    expect(agendaSlots(evs, t("09T10:00"))).toEqual([{ time: t("08T13:00"), outcome: "done" }]);
  });
  it("reopened goes back to pending", () => {
    expect(agendaSlots([ev("BOOKED", "01T12:00", "08T13:00"), ev("NO_SHOW", "08T14:00"), ev("REOPENED", "08T15:00")], null)[0].outcome).toBe("pending");
  });
});

describe("funnelEntries (A, P)", () => {
  const d = (s: string) => new Date(`2026-12-${s}T12:00:00.000Z`);
  it("first entry only: back and forward again counts once", () => {
    const e = funnelEntries([{ rank: 0, enteredAt: d("01") }, { rank: 1, enteredAt: d("08") }, { rank: 2, enteredAt: d("10") }, { rank: 1, enteredAt: d("15") }, { rank: 2, enteredAt: d("20") }], null);
    expect(e).toEqual({ realizedAt: d("08"), aprofAt: d("10"), propostaAt: null });
  });
  it("straight to Proposta: A and P at the same time (and realized)", () => {
    expect(funnelEntries([{ rank: 0, enteredAt: d("01") }, { rank: 3, enteredAt: d("09") }], null)).toEqual({ realizedAt: d("09"), aprofAt: d("09"), propostaAt: d("09") });
  });
  it("won = every step", () => {
    expect(funnelEntries([{ rank: 0, enteredAt: d("01") }], d("12"))).toEqual({ realizedAt: d("12"), aprofAt: d("12"), propostaAt: d("12") });
  });
});

describe("config and formats", () => {
  it("stored config over defaults; invalid falls back", () => {
    expect(hunterScoreConfig({ capP: 2 })).toEqual({ ...DEFAULT_HUNTER_SCORE, capP: 2 });
    expect(hunterScoreConfig({ tBar: 0 })).toEqual(DEFAULT_HUNTER_SCORE);
    expect(hunterScoreConfig(null)).toEqual(DEFAULT_HUNTER_SCORE);
  });
  it("BR formats", () => {
    expect([fmtScore(16.134), fmtF(0.94268), fmtRate(0.7733), fmtRate(null)]).toEqual(["16,1", "0,943", "77,3%", "—"]);
  });
});

describe("cycleStandings (Competição: sum of the weekly Notas)", () => {
  const r = (memberId: string, position: number, score: number, o: Partial<{ M: number; A: number; P: number; noShows: number }> = {}) =>
    ({ memberId, position, score, points: score, noShows: o.noShows ?? 0, M: o.M ?? 1, C: 0, R: 0, A: o.A ?? 0, P: o.P ?? 0 });
  it("sums Notas and counts; a week without events adds nothing; weeks won", () => {
    const s = cycleStandings([[r("ana", 1, 16.1), r("bia", 2, 9.6)], [r("bia", 1, 25.9, { A: 2, P: 1 })], []]);
    expect(s.map((x) => [x.memberId, +x.score.toFixed(1), x.weeks, x.weeksWon, x.position])).toEqual([["bia", 35.5, 2, 1, 1], ["ana", 16.1, 1, 1, 2]]);
    expect(s[0]).toMatchObject({ A: 2, P: 1, M: 2 });
  });
  it("ties: more A+P, then fewer no-shows, then more M", () => {
    const s = cycleStandings([[r("m", 1, 5, { M: 3 }), r("ns", 2, 5, { noShows: 2 }), r("ok", 3, 5), r("ap", 4, 5, { A: 1 })]]);
    expect(s.map((x) => x.memberId)).toEqual(["ap", "m", "ok", "ns"]);
  });
});
