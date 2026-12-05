import { describe, it, vi, beforeEach, expect, Mock } from "vitest";

vi.mock("@/backend/services/db", () => {
  const m = () => ({ findUnique: vi.fn(), findMany: vi.fn().mockResolvedValue([]), groupBy: vi.fn().mockResolvedValue([]), update: vi.fn() });
  return { default: Object.fromEntries(["orgConfig", "at", "pdDeal", "pdDealStage", "pipedriveStage", "member"].map((n) => [n, m()])) };
});

import prisma from "@/backend/services/db";
import { getHunterWeek, mondayOf } from "@/backend/services/metrics/hunter-week";

const db = prisma as unknown as Record<string, Record<string, Mock>>;
const T = (s: string) => new Date(s);
// week Mon 07/12 → Sun 13/12/2026 (São Paulo = UTC-3)
const ev = (type: string, at: string, to?: string) => ({ type, occurredAt: T(at), createdAt: T(at), newScheduledFor: to ? T(to) : null });

beforeEach(() => {
  vi.clearAllMocks();
  db.orgConfig.findUnique.mockResolvedValue({ timezone: "America/Sao_Paulo", hunterScore: {} });
  db.pipedriveStage.findMany.mockResolvedValue([
    { stageId: 108, funnelStage: "AT_DIAGNOSTICO_MARCADA" }, { stageId: 31, funnelStage: "AT_DIAGNOSTICO_REALIZADA" },
    { stageId: 33, funnelStage: "AT_APROFUNDAMENTO_MARCADA" }, { stageId: 34, funnelStage: "PROPOSTA_AGENDADA" },
  ]);
  db.member.findMany.mockResolvedValue([{ id: "h1", displayName: "Ana", login: "ana" }, { id: "h2", displayName: "Bruno", login: "bruno" }]);
});

describe("mondayOf", () => {
  it("Monday of the week (Sunday belongs to the week before)", () => {
    expect([mondayOf("2026-12-07"), mondayOf("2026-12-09"), mondayOf("2026-12-13"), mondayOf("2026-12-14")]).toEqual(["2026-12-07", "2026-12-07", "2026-12-07", "2026-12-14"]);
  });
});

describe("getHunterWeek", () => {
  it("counts M, C, R, A, P per hunter and ranks them", async () => {
    db.at.groupBy.mockResolvedValue([{ hunterId: "h1", _count: { _all: 2 } }, { hunterId: "h2", _count: { _all: 1 } }]);
    db.at.findMany
      .mockResolvedValueOnce([ // agenda
        { hunterId: "h1", pipedriveDealId: null, events: [ev("BOOKED", "2026-12-01T12:00Z", "2026-12-08T13:00Z"), ev("DONE", "2026-12-08T14:00Z")] },
        { hunterId: "h1", pipedriveDealId: null, events: [ev("BOOKED", "2026-12-01T12:00Z", "2026-12-09T13:00Z"), ev("NO_SHOW", "2026-12-09T14:00Z")] },
        // moved away with notice: not in this week's agenda
        { hunterId: "h1", pipedriveDealId: null, events: [ev("BOOKED", "2026-12-01T12:00Z", "2026-12-10T13:00Z"), ev("RESCHEDULED", "2026-12-09T12:00Z", "2026-12-17T13:00Z")] },
        // no outcome registered, but the card went straight to Proposta: realized (+A +P this week)
        { hunterId: "h2", pipedriveDealId: 7, events: [ev("BOOKED", "2026-12-02T12:00Z", "2026-12-08T13:00Z")] },
        // no outcome and no card: pending
        { hunterId: "h2", pipedriveDealId: null, events: [ev("BOOKED", "2026-12-02T12:00Z", "2026-12-11T13:00Z")] },
      ])
      .mockResolvedValueOnce([{ pipedriveDealId: 7, hunterId: "h2" }, { pipedriveDealId: 8, hunterId: "h1" }]); // AT hunter per card
    db.pdDealStage.findMany
      .mockResolvedValueOnce([{ dealId: 7 }, { dealId: 8 }, { dealId: 9 }]) // moved in the week
      .mockResolvedValueOnce([
        { dealId: 7, stageId: 108, enteredAt: T("2026-12-02T12:00Z") }, { dealId: 7, stageId: 34, enteredAt: T("2026-12-08T20:00Z") },
        // card 8: Aprofundamento back in November, back to Realizada and forward again this week → no A again
        { dealId: 8, stageId: 33, enteredAt: T("2026-11-20T12:00Z") }, { dealId: 8, stageId: 31, enteredAt: T("2026-12-01T12:00Z") }, { dealId: 8, stageId: 33, enteredAt: T("2026-12-09T12:00Z") },
        // card 9: no AT in the app, the card's hunter is Ana
        { dealId: 9, stageId: 33, enteredAt: T("2026-12-10T12:00Z") },
      ]);
    db.pdDeal.findMany
      .mockResolvedValueOnce([]) // won in the week
      .mockResolvedValueOnce([{ dealId: 7, memberId: "h1", wonTime: null }, { dealId: 8, memberId: "h1", wonTime: null }, { dealId: 9, memberId: "h1", wonTime: null }]);

    const r = await getHunterWeek("2026-12-09");
    expect(r.week).toEqual({ monday: "2026-12-07", sunday: "2026-12-13" });
    expect(r.pending).toBe(1);
    const by = Object.fromEntries(r.ranking.map((x) => [x.name, x]));
    expect(by.Ana).toMatchObject({ M: 2, C: 2, R: 1, noShows: 1, A: 1, P: 0 });
    // the AT's hunter owns card 7 even though the card says Ana
    expect(by.Bruno).toMatchObject({ M: 1, C: 1, R: 1, A: 1, P: 1, position: 1 });
    expect(by.Bruno.score).toBeCloseTo((1 + 1.2 + 2.9 + 7.3) * ((1 + 4 * 0.82) / 5 / 0.82), 5);
    // the week bounds are São Paulo midnights
    expect(db.at.groupBy.mock.calls[0][0].where.bookedAt).toEqual({ gte: T("2026-12-07T03:00:00Z"), lt: T("2026-12-14T03:00:00Z") });
    // only ATs Diagnósticas count for M and C
    expect(db.at.groupBy.mock.calls[0][0].where.type).toBe("DIAGNOSTICO");
    expect(db.at.findMany.mock.calls[0][0].where.type).toBe("DIAGNOSTICO");
  });

  it("uses the stored constants", async () => {
    db.orgConfig.findUnique.mockResolvedValue({ timezone: "America/Sao_Paulo", hunterScore: { wM: 2 } });
    db.at.groupBy.mockResolvedValue([{ hunterId: "h1", _count: { _all: 3 } }]);
    const r = await getHunterWeek("2026-12-09");
    expect(r.config.wM).toBe(2);
    expect(r.ranking[0]).toMatchObject({ M: 3, points: 6, score: 6 });
  });
});
