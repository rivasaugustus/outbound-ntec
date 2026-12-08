import { describe, it, vi, beforeEach, expect, Mock } from "vitest";

vi.mock("@/backend/services/db", () => {
  const m = () => ({ findUnique: vi.fn(), findFirst: vi.fn().mockResolvedValue(null), findMany: vi.fn().mockResolvedValue([]), count: vi.fn().mockResolvedValue(0), groupBy: vi.fn().mockResolvedValue([]) });
  const names = ["cadenceStep", "holiday", "orgConfig", "cycle", "week", "cycleMember", "at", "companyProspection", "approach", "pdDealStage", "pdDeal", "pipedriveStage", "allocation", "resumption"];
  return { default: Object.fromEntries(names.map((n) => [n, m()])) };
});
vi.mock("@/backend/services/cycles", () => ({ getCurrentPeriod: vi.fn() }));
vi.mock("@/backend/services/ats", () => ({ countReconciliation: vi.fn().mockResolvedValue({ total: 1 }) }));
vi.mock("@/backend/services/metrics/queries", () => ({ touchesByMemberDay: vi.fn(), lateTouchesOf: vi.fn(), repliesByDay: vi.fn(), lotCounts: vi.fn(), touchesByLot: vi.fn() }));

import prisma from "@/backend/services/db";
import * as cycles from "@/backend/services/cycles";
import * as q from "@/backend/services/metrics/queries";
import { getEvolution } from "@/backend/services/metrics/evolution";
import { getHome } from "@/backend/services/metrics/home";

const db = prisma as unknown as Record<string, Record<string, Mock>>;
const NOW = new Date("2026-12-16T15:00:00Z"); // Wednesday of S02
const d = (ymd: string) => new Date(`${ymd}T00:00:00.000Z`);
const CYCLE = { id: "c1", code: "26.2", name: "Ciclo 26.2" };
const S1 = { id: "w1", number: 1, startsOn: d("2026-12-07"), endsOn: d("2026-12-11"), atTarget: 2, companyTarget: 10 };
const S2 = { id: "w2", number: 2, startsOn: d("2026-12-14"), endsOn: d("2026-12-18"), atTarget: 3, companyTarget: 10 };
const booked = (ymd: string) => new Date(`${ymd}T14:00:00Z`);

beforeEach(() => {
  vi.clearAllMocks();
  db.orgConfig.findUnique.mockResolvedValue({ timezone: "America/Sao_Paulo" });
  db.cadenceStep.findMany.mockResolvedValue([{ step: 1, label: "Conexão", channel: "LINKEDIN", offsetBusinessDays: 0, active: true }]);
  db.cycleMember.findMany.mockResolvedValue([
    { roles: ["HUNTER"], cycle: { kind: "CYCLE" }, member: { id: "h1", displayName: "Ana", login: "ana" } },
    { roles: ["HUNTER"], cycle: { kind: "CYCLE" }, member: { id: "h2", displayName: "Bruno", login: "bruno" } },
  ]);
  (cycles.getCurrentPeriod as Mock).mockResolvedValue({ cycle: CYCLE, week: S2 });
  db.approach.findMany.mockResolvedValue([]);
  db.at.count.mockReset().mockResolvedValue(0);
  (q.lotCounts as Mock).mockResolvedValue([]);
  (q.touchesByLot as Mock).mockResolvedValue([]);
});

describe("getEvolution", () => {
  it("no cycle: empty", async () => {
    (cycles.getCurrentPeriod as Mock).mockResolvedValue({ cycle: null, week: null });
    expect(await getEvolution({}, NOW)).toEqual({ today: "2026-12-16", cycle: null, weeks: [], lots: [], hunters: [] });
  });

  it("weekly series, team and per hunter", async () => {
    db.week.findMany.mockResolvedValue([S1, S2]);
    db.at.findMany.mockResolvedValue([
      { id: "a1", hunterId: "h1", bookedAt: booked("2026-12-08"), approachId: "p1", pipedriveDealId: null, pipedriveStageId: 33 },
      { id: "a2", hunterId: "h2", bookedAt: booked("2026-12-10"), approachId: null, pipedriveDealId: null, pipedriveStageId: null },
      { id: "a3", hunterId: "h1", bookedAt: booked("2026-12-15"), approachId: "p3", pipedriveDealId: null, pipedriveStageId: null },
      { id: "a4", hunterId: "h1", bookedAt: booked("2026-12-12"), approachId: null, pipedriveDealId: null, pipedriveStageId: null }, // Saturday: no week
    ]);
    db.pipedriveStage.findMany.mockResolvedValue([{ stageId: 33 }]);
    db.companyProspection.groupBy.mockResolvedValue([
      { memberId: "h1", prospectedOn: d("2026-12-07"), _count: { _all: 10 } }, { memberId: "h2", prospectedOn: d("2026-12-08"), _count: { _all: 7 } },
      { memberId: "h1", prospectedOn: d("2026-12-14"), _count: { _all: 4 } },
    ]);
    (q.touchesByMemberDay as Mock).mockResolvedValue([{ memberId: "h1", sentOn: "2026-12-08", sent: 20, late: 2 }, { memberId: "h2", sentOn: "2026-12-09", sent: 20, late: 6 }, { memberId: "h1", sentOn: "2026-12-15", sent: 10, late: 0 }]);
    (q.lateTouchesOf as Mock).mockResolvedValue([{ plannedOn: "2026-12-10", sentOn: "2026-12-14" }, { plannedOn: "2026-12-11", sentOn: "2026-12-15" }]);
    (q.repliesByDay as Mock).mockResolvedValue([{ respondedOn: "2026-12-09", replies: 4, positive: 2 }]);
    // one late approach right now (cadence started Monday S01, nothing sent)
    db.approach.findMany.mockResolvedValue([{ id: "p9", memberId: "h2", status: "IN_CADENCE", currentRound: 1, cadenceStartOn: d("2026-12-07"), closeReason: null, companyProspectionId: null, contact: { noWhatsapp: false, personaId: null, personaSuggestedId: null, company: null }, touches: [], resumptions: [] }]);

    (q.lotCounts as Mock).mockResolvedValue([
      { weekId: "w1", memberId: "h1", companies: 10, contacts: 30, sent: 60, replies: 6, positive: 3, ats: 2, discarded: 0 },
      { weekId: "w1", memberId: "h2", companies: 7, contacts: 10, sent: 20, replies: 2, positive: 0, ats: 0, discarded: 1 },
      { weekId: "w2", memberId: "h1", companies: 4, contacts: 0, sent: 0, replies: 0, positive: 0, ats: 0, discarded: 0 },
      { weekId: "w1", memberId: "x9", companies: 50, contacts: 50, sent: 50, replies: 50, positive: 50, ats: 50, discarded: 0 },
    ]);
    const e = await getEvolution({}, NOW);
    const [w1, w2] = e.weeks;
    expect(w1).toMatchObject({ number: 1, partial: false, ats: 2, atTarget: 2, targetMet: true, companiesPerHunter: 8.5, touches: 40, onTime: { pct: 80 }, lateOpen: 2, replyRate: { pct: 10 }, positiveToAt: { n: 1, d: 2, pct: 50 }, advanced: 1 });
    expect(w2).toMatchObject({ number: 2, partial: true, ats: 1, targetMet: false, companiesPerHunter: 2, touches: 10, onTime: { pct: 100 }, lateOpen: 1 }); // 0 rebuilt + 1 late now
    expect(e.summary).toEqual({ ats: 3, perWeek: 1.5, best: { number: 1, ats: 2 }, targetMet: 1, closedWithTarget: 1 });
    expect(e.hunters).toEqual([
      { memberId: "h1", name: "Ana", login: "ana", prospects: true, ats: [1, 1], companies: [10, 4], onTime: [90, 100] },
      { memberId: "h2", name: "Bruno", login: "bruno", prospects: true, ats: [1, 0], companies: [7, 0], onTime: [70, null] },
    ]);
    // por lote: S1's companies and what their contacts gave (Bruno's S2 lot is still empty); not this cycle's hunter → out
    expect(e.lots.map((l) => [l.number, l.companies, l.contacts, l.contactsPerCompany, l.replyRate.pct, l.ats, l.hunters.map((h) => [h.name, h.contacts])])).toEqual([
      [1, 17, 40, 2.4, 10, 2, [["Ana", 30], ["Bruno", 10]]],
      [2, 4, 0, 0, null, 0, [["Ana", 0]]],
    ]);
    // only weeks already started
    expect(db.week.findMany.mock.calls[0][0].where.startsOn).toEqual({ lte: d("2026-12-16") });
  });
});

describe("companies count by the lot week (decision 2026-12-08)", () => {
  it("Evolução: a company registered in S1 for the S2 lot counts in S2; without a lot, by the date", async () => {
    db.week.findMany.mockResolvedValue([S1, S2]);
    db.at.findMany.mockResolvedValue([]);
    db.pipedriveStage.findMany.mockResolvedValue([]);
    db.companyProspection.groupBy.mockResolvedValue([
      { memberId: "h1", weekId: "w2", prospectedOn: d("2026-12-11"), _count: { _all: 5 } },
      { memberId: "h1", weekId: null, prospectedOn: d("2026-12-08"), _count: { _all: 3 } },
    ]);
    (q.touchesByMemberDay as Mock).mockResolvedValue([]); (q.lateTouchesOf as Mock).mockResolvedValue([]); (q.repliesByDay as Mock).mockResolvedValue([]);
    const e = await getEvolution({}, NOW);
    expect(e.hunters.find((h) => h.memberId === "h1")?.companies).toEqual([3, 5]);
    const where = db.companyProspection.groupBy.mock.calls[0][0].where;
    expect(where.OR).toEqual([{ weekId: { in: ["w1", "w2"] } }, { weekId: null, prospectedOn: { gte: d("2026-12-07"), lte: d("2026-12-18") } }]);
  });
  it("Início: the count is by the lot week, falling back to the date", async () => {
    db.companyProspection.count.mockResolvedValue(4);
    await getHome({ memberId: "h1", leader: false, cycleId: "c1" }, NOW);
    expect(db.companyProspection.count.mock.calls[0][0].where).toEqual({
      memberId: "h1",
      OR: [{ weekId: "w2" }, { weekId: null, prospectedOn: { gte: S2.startsOn, lte: S2.endsOn } }],
    });
  });
});

describe("ingressantes after the hackathon (no company target)", () => {
  const withIngressante = () => db.cycleMember.findMany.mockResolvedValue([
    { roles: ["HUNTER"], cycle: { kind: "CYCLE" }, member: { id: "h1", displayName: "Ana", login: "ana" } },
    { roles: ["INGRESSANTE"], cycle: { kind: "CYCLE" }, member: { id: "h2", displayName: "Bruno", login: "bruno" } },
  ]);
  it("Evolução: companies per hunter is over hunters only", async () => {
    withIngressante();
    db.week.findMany.mockResolvedValue([S1]);
    db.companyProspection.groupBy.mockResolvedValue([{ memberId: "h1", prospectedOn: d("2026-12-07"), _count: { _all: 10 } }, { memberId: "h2", prospectedOn: d("2026-12-08"), _count: { _all: 2 } }]);
    (q.touchesByMemberDay as Mock).mockResolvedValue([]); (q.lateTouchesOf as Mock).mockResolvedValue([]); (q.repliesByDay as Mock).mockResolvedValue([]);
    const e = await getEvolution({}, NOW);
    expect(e.weeks[0].companiesPerHunter).toBe(10);
    expect(e.hunters.map((h) => [h.name, h.prospects, h.companies[0]])).toEqual([["Ana", true, 10], ["Bruno", false, 2]]);
  });
  it("Início: no companyTarget for the ingressante; the hackathon gives it back", async () => {
    withIngressante();
    expect((await getHome({ memberId: "h2", leader: false, cycleId: "c1" }, NOW)).me).toMatchObject({ companyTarget: null });
    db.cycleMember.findMany.mockResolvedValue([{ roles: ["INGRESSANTE"], cycle: { kind: "HACKATHON" }, member: { id: "h2", displayName: "Bruno", login: "bruno" } }]);
    expect((await getHome({ memberId: "h2", leader: false, cycleId: "c1" }, NOW)).me).toMatchObject({ companyTarget: 10 });
  });
});

describe("getHome", () => {
  it("no week: just today", async () => {
    (cycles.getCurrentPeriod as Mock).mockResolvedValue({ cycle: null, week: null });
    expect(await getHome({ memberId: "h1", leader: false, cycleId: null }, NOW)).toEqual({ today: "2026-12-16", week: null });
  });

  it("hunter: team and own numbers, no leadership block", async () => {
    db.at.count.mockResolvedValueOnce(2).mockResolvedValueOnce(1); // team, mine
    db.companyProspection.count.mockResolvedValue(6);
    db.allocation.findUnique.mockResolvedValue({ sector: { name: "Saúde" }, subsector: { name: "Hospitais" } });
    // in cadence: the S1 lot (prospected in Varejo), from this week's touches
    (q.touchesByLot as Mock).mockResolvedValue([{ memberId: "h1", lotWeekId: "w1", sent: 12 }]);
    db.allocation.findMany.mockResolvedValue([{ weekId: "w1", memberId: "h1", sector: { name: "Varejo" }, subsector: null }]);
    db.resumption.count.mockResolvedValue(2);
    const h = await getHome({ memberId: "h1", leader: false, cycleId: "c1" }, NOW);
    expect(h).toMatchObject({
      week: { number: 2, atTarget: 3, companyTarget: 10, businessDaysLeft: 3 },
      team: { ats: 2, missing: 1 },
      me: { ats: 1, companies: 6, lateToday: 0, resumptionsDue: 2, sector: "Hospitais", cadenceSector: "Varejo" },
      leadership: null,
    });
    expect(cycles.getCurrentPeriod).toHaveBeenCalledWith("c1", d("2026-12-16"));
  });

  it("leadership: team attention numbers; no member → no own block", async () => {
    db.at.count.mockResolvedValueOnce(3).mockResolvedValueOnce(1).mockResolvedValueOnce(2).mockResolvedValueOnce(1).mockResolvedValueOnce(1);
    db.companyProspection.count.mockResolvedValue(17);
    const h = await getHome({ memberId: null, leader: true, cycleId: null }, NOW);
    expect(h.me).toBeNull();
    expect(db.at.count.mock.calls.at(-3)?.[0].where.OR).toEqual([{ cycleId: "c1" }, { cycleId: null }]); // meetings scoped to the cycle
    expect(h.leadership).toEqual({ hunters: 2, companies: 17, companiesPerHunter: 8.5, lateTouches: 0, atsWithoutCard: 1, meetings: { past: 2, done: 1, noShows: 1 }, reconciliation: 1, nextWeek: null });
  });

  it("leadership: next week's targets and allocations of who has the company target", async () => {
    db.week.findFirst.mockResolvedValue({ id: "w3", number: 3, startsOn: d("2026-12-21"), endsOn: d("2026-12-25"), atTarget: null, companyTarget: 10 });
    db.allocation.count.mockResolvedValue(1);
    const h = await getHome({ memberId: null, leader: true, cycleId: null }, NOW);
    expect(db.week.findFirst.mock.calls[0][0].where).toEqual({ cycleId: "c1", number: 3 });
    expect(h.leadership?.nextWeek).toEqual({ id: "w3", number: 3, startsOn: "2026-12-21", endsOn: "2026-12-25", atTarget: null, companyTarget: 10, allocated: 1, toAllocate: expect.any(Number) });
    expect(db.allocation.count.mock.calls[0][0].where.weekId).toBe("w3");
  });
});
