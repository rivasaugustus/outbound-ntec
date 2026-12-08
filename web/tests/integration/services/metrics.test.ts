import { describe, it, vi, beforeEach, expect, Mock } from "vitest";

vi.mock("@/backend/services/db", () => {
  const m = () => ({ findUnique: vi.fn(), findFirst: vi.fn().mockResolvedValue(null), findMany: vi.fn().mockResolvedValue([]), count: vi.fn().mockResolvedValue(0), groupBy: vi.fn().mockResolvedValue([]) });
  const names = ["cadenceStep", "holiday", "orgConfig", "week", "cycleMember", "allocation", "at", "companyProspection", "resumption", "approach", "pdDealStage", "pdDeal", "pipedriveStage", "messageTemplate", "sector", "persona", "weekScore"];
  return { default: Object.fromEntries(names.map((n) => [n, m()])) };
});
vi.mock("@/backend/services/cycles", () => ({ getCurrentPeriod: vi.fn() }));
vi.mock("@/backend/services/ats", () => ({ countReconciliation: vi.fn().mockResolvedValue({ total: 2 }) }));
vi.mock("@/backend/services/metrics/hunter-week", () => ({
  mondayOf: (d: string) => d, getHunterWeek: vi.fn().mockResolvedValue({ ranking: [{ position: 1, memberId: "x9", name: "Ingressante do hackathon", score: 12 }, { position: 2, memberId: "h1", name: "Ana", score: 9.6 }] }),
  getHunterScoreConfig: vi.fn(), updateHunterScoreConfig: vi.fn(),
}));
vi.mock("@/backend/services/metrics/queries", () => ({
  touchCounts: vi.fn(), replyCounts: vi.fn(), conversionCounts: vi.fn(), weekTouchesByMember: vi.fn(), weekRepliesByMember: vi.fn(),
  importsByLot: vi.fn(), lotCounts: vi.fn(), touchesByLot: vi.fn(),
}));

import prisma from "@/backend/services/db";
import * as hwMod from "@/backend/services/metrics/hunter-week";
import * as cycles from "@/backend/services/cycles";
import * as q from "@/backend/services/metrics/queries";
import { getWeekPanel } from "@/backend/services/metrics";

const db = prisma as unknown as Record<string, Record<string, Mock>>;
const NOW = new Date("2026-12-09T15:00:00Z"); // Wednesday, São Paulo
const d = (ymd: string) => new Date(`${ymd}T00:00:00.000Z`);
const WEEK = { id: "w1", number: 2, startsOn: d("2026-12-07"), endsOn: d("2026-12-11"), atTarget: 6, companyTarget: 10, cycle: { id: "c1", code: "26.2", name: "Ciclo 26.2" } };
const sector = (id: string, name: string) => ({ company: { sector: { id, name } } });

beforeEach(() => {
  vi.clearAllMocks();
  db.orgConfig.findUnique.mockResolvedValue({ timezone: "America/Sao_Paulo" });
  db.cadenceStep.findMany.mockResolvedValue([{ step: 1, label: "Conexão", channel: "LINKEDIN", offsetBusinessDays: 0, active: true }, { step: 2, label: "WhatsApp", channel: "WHATSAPP", offsetBusinessDays: 2, active: true }]);
  db.week.findUnique.mockResolvedValue(WEEK);
  db.cycleMember.findMany.mockResolvedValue([
    { roles: ["INGRESSANTE"], cycle: { kind: "CYCLE" }, member: { id: "h2", displayName: "Bruno", login: "bruno" } },
    { roles: ["HUNTER"], cycle: { kind: "CYCLE" }, member: { id: "h1", displayName: "Ana", login: "ana" } },
  ]);
  // this week's allocations (sector prospecting now); with OR = the lot weeks' allocations (sector in cadence)
  db.allocation.findMany.mockImplementation(async ({ where }: { where: { weekId?: string; OR?: unknown } }) =>
    where.OR ? [{ weekId: "w0", memberId: "h1", sector: { name: "Varejo" }, subsector: null }] : [{ memberId: "h1", sector: { name: "Saúde" } }]);
  (q.importsByLot as Mock).mockResolvedValue([]);
  (q.lotCounts as Mock).mockResolvedValue([]);
  (q.touchesByLot as Mock).mockResolvedValue([]);
  db.at.findMany.mockResolvedValue([
    { id: "a1", bookedAt: new Date("2026-12-07T14:00:00Z"), hunterId: "h1", status: "DONE", pipedriveDealId: 10, pipedriveStageId: 31, contact: sector("s1", "Saúde"), approach: null },
    { id: "a2", bookedAt: new Date("2026-12-08T14:00:00Z"), hunterId: "h1", status: "SCHEDULED", pipedriveDealId: null, pipedriveStageId: 34, contact: null, approach: { contact: sector("s1", "Saúde") } },
    { id: "a3", bookedAt: new Date("2026-12-08T14:00:00Z"), hunterId: "h2", status: "SCHEDULED", pipedriveDealId: 11, pipedriveStageId: 33, contact: sector("s2", "Varejo"), approach: null },
    { id: "a4", bookedAt: new Date("2026-12-09T14:00:00Z"), hunterId: null, status: "SCHEDULED", pipedriveDealId: null, pipedriveStageId: null, contact: null, approach: null },
  ]);
  db.pdDeal.findMany.mockResolvedValue([{ dealId: 10, status: "OPEN" }, { dealId: 11, status: "OPEN" }]);
  db.pdDealStage.findMany.mockResolvedValue([{ dealId: 10, stageId: 108 }, { dealId: 10, stageId: 33 }, { dealId: 11, stageId: 108 }]);
  db.pipedriveStage.findMany.mockResolvedValue([{ stageId: 33 }, { stageId: 34 }]);
  db.companyProspection.groupBy.mockResolvedValue([{ memberId: "h1", _count: { _all: 10 } }, { memberId: "h2", _count: { _all: 6 } }]);
  db.resumption.count.mockResolvedValueOnce(3).mockResolvedValueOnce(1);
  // Bruno has one approach whose first touch was due Monday and wasn't sent
  db.approach.findMany.mockResolvedValue([{ id: "p1", memberId: "h2", status: "IN_CADENCE", currentRound: 1, cadenceStartOn: d("2026-12-07"), closeReason: null, companyProspectionId: null, contact: { noWhatsapp: false, personaId: null, personaSuggestedId: null, company: null }, touches: [], resumptions: [] }]);
  (q.weekTouchesByMember as Mock).mockResolvedValue([{ memberId: "h1", sent: 20, late: 5 }]);
  (q.weekRepliesByMember as Mock).mockResolvedValue([{ memberId: "h1", replies: 4, positive: 2 }]);
  (q.touchCounts as Mock).mockResolvedValue([{ step: 1, channel: "LINKEDIN", templateId: "t1", sent: 40 }, { step: 2, channel: "WHATSAPP", templateId: null, sent: 10 }]);
  (q.replyCounts as Mock).mockResolvedValue([
    { step: 1, channel: "LINKEDIN", templateId: "t1", replies: 4, positive: 2 },
    { step: 0, channel: null, templateId: null, replies: 1, positive: 1 },
    { step: null, channel: null, templateId: null, replies: 2, positive: 0 },
  ]);
  db.messageTemplate.findMany.mockResolvedValue([{ id: "t1", code: "IN01", version: 2, step: 1 }]);
  (q.conversionCounts as Mock).mockResolvedValue([
    { sectorId: "s1", personaId: "p1", prospects: 30, positive: 6, ats: 3, atsFromPositive: 3 },
    { sectorId: "s2", personaId: null, prospects: 20, positive: 4, ats: 1, atsFromPositive: 1 },
  ]);
  db.sector.findMany.mockResolvedValue([{ id: "s1", name: "Saúde" }, { id: "s2", name: "Varejo" }]);
  db.persona.findMany.mockResolvedValue([{ id: "p1", label: "Dono" }]);
});

describe("getWeekPanel", () => {
  it("no week (no cycle yet): just today", async () => {
    (cycles.getCurrentPeriod as Mock).mockResolvedValue({ cycle: null, week: null });
    expect(await getWeekPanel({}, NOW)).toEqual({ today: "2026-12-09", week: null });
  });

  it("answers the week questions", async () => {
    const p = await getWeekPanel({ weekId: "w1" }, NOW);
    expect(p.week).toMatchObject({ number: 2, startsOn: "2026-12-07", endsOn: "2026-12-11", partial: true });
    // Q3: 3 ATs before today in 2 days → 1.5/day; 4 + 1.5 × 3 left → 9 ≥ 6
    expect(p.pace).toMatchObject({ done: 4, target: 6, missing: 2, elapsed: 2, left: 3, perDay: 1.5, projected: 9, signal: "ok" });
    // Q1: sector of the AT's contact, else of its approach's contact
    expect(p.sectors).toEqual([{ sectorId: "s1", name: "Saúde", ats: 2 }, { sectorId: "s2", name: "Varejo", ats: 1 }, { sectorId: null, name: "Sem setor", ats: 1 }]);
    // Q7/Q5/Q6 per hunter, sorted by name
    const [ana, bruno] = p.hunters!;
    expect(ana).toMatchObject({ name: "Ana", prospects: true, sector: "Saúde", ats: 2, advanced: 2, share: 3, companies: 10, prospection: "ok", touches: 20, lateTouches: 5, onTime: { pct: 75 }, lateToday: 0, severity: null, replies: 4, positive: 2 });
    // Bruno is an ingressante after the hackathon: the company target doesn't apply
    expect(bruno).toMatchObject({ name: "Bruno", sector: null, ats: 1, advanced: 0, prospects: false, companies: 6, prospection: null, touches: 0, onTime: { pct: null }, lateToday: 1, severity: "low" });
    expect(p.noHunter).toBe(1);
    // Q2 = top of the Hunter da Semana ranking, Q10 (card history for a1 and a3; a2 by its own stage), Q11, Q12
    expect(p.hunterOfWeek).toMatchObject({ position: 2, memberId: "h1", score: 9.6 }); // best of this cycle
    expect(p.advanced).toEqual({ count: 2, of: 4 });
    expect(p.resumptions).toEqual({ dueThisWeek: 3, overdue: 1 });
    expect(p.reconciliation).toBe(2);
    // ATs scoped to the cycle (or the queue)
    expect(db.at.findMany.mock.calls[0][0].where.type).toBe("DIAGNOSTICO");
    expect(db.at.findMany.mock.calls[0][0].where.OR).toEqual([{ cycleId: "c1" }, { cycleId: null }]);
  });

  it("Q6 counts companies by the lot week (weekId), falling back to the date for prospections without one", async () => {
    await getWeekPanel({ weekId: "w1" }, NOW);
    expect(db.companyProspection.groupBy.mock.calls[0][0].where).toEqual({
      OR: [{ weekId: "w1" }, { weekId: null, prospectedOn: { gte: WEEK.startsOn, lte: WEEK.endsOn } }],
    });
  });

  it("the Painel's week picker: the cycle's started weeks; the current week has the 'now' numbers", async () => {
    db.week.findMany.mockResolvedValueOnce([{ id: "w0", number: 1, startsOn: d("2026-11-30"), endsOn: d("2026-12-04") }, { id: "w1", number: 2, startsOn: d("2026-12-07"), endsOn: d("2026-12-11") }]);
    const p = await getWeekPanel({ weekId: "w1" }, NOW);
    expect(p.current).toBe(true);
    expect(p.weeks).toEqual([{ id: "w0", number: 1, startsOn: "2026-11-30", endsOn: "2026-12-04" }, { id: "w1", number: 2, startsOn: "2026-12-07", endsOn: "2026-12-11" }]);
    expect(db.week.findMany.mock.calls.find((c) => c[0].where?.cycleId)![0].where).toEqual({ cycleId: "c1", startsOn: { lte: d("2026-12-09") } });
  });

  it("a past week: no 'late today' (that is a number of now)", async () => {
    db.week.findUnique.mockResolvedValue({ ...WEEK, id: "w0", number: 1, startsOn: d("2026-11-30"), endsOn: d("2026-12-04") });
    db.approach.findMany.mockClear();
    const p = await getWeekPanel({ weekId: "w0" }, NOW);
    expect(p.current).toBe(false);
    expect(p.week).toMatchObject({ number: 1, partial: false });
    expect(p.hunters!.every((h) => h.lateToday === 0 && h.severity === null)).toBe(true);
  });

  it("a week chosen by number in the picker: looked up in the cycle (started weeks only)", async () => {
    (cycles.getCurrentPeriod as Mock).mockResolvedValue({ cycle: { id: "c1" }, week: null });
    db.week.findFirst.mockResolvedValueOnce({ ...WEEK, id: "w0", number: 1, startsOn: d("2026-11-30"), endsOn: d("2026-12-04") });
    const p = await getWeekPanel({ week: 1 }, NOW);
    expect(p.week).toMatchObject({ id: "w0", number: 1 });
    expect(db.week.findFirst.mock.calls[0][0].where).toEqual({ cycleId: "c1", number: 1, startsOn: { lte: d("2026-12-09") } });
    expect(db.week.findUnique).not.toHaveBeenCalled();
  });

  it("lote: imports of the week by lot, the n-1 lot with what its contacts gave, sector in cadence", async () => {
    db.week.findFirst.mockResolvedValue({ id: "w0", number: 1 }); // S1 = the lot before S2
    (q.importsByLot as Mock).mockResolvedValue([
      { memberId: "h1", lotWeekId: "w0", contacts: 30 }, { memberId: "h1", lotWeekId: "w1", contacts: 5 },
      { memberId: "h2", lotWeekId: null, contacts: 4 }, { memberId: "h2", lotWeekId: "wOld", contacts: 1 },
      { memberId: "x9", lotWeekId: "w0", contacts: 50 }, // not a hunter of this cycle
    ]);
    (q.lotCounts as Mock).mockResolvedValue([
      { weekId: "w0", memberId: "h1", companies: 10, contacts: 30, sent: 60, replies: 6, positive: 3, ats: 2, discarded: 1 },
      { weekId: "w0", memberId: "h2", companies: 5, contacts: 10, sent: 20, replies: 2, positive: 1, ats: 0, discarded: 0 },
      { weekId: "w1", memberId: "h1", companies: 8, contacts: 5, sent: 5, replies: 0, positive: 0, ats: 0, discarded: 0 },
      { weekId: "w0", memberId: "x9", companies: 99, contacts: 99, sent: 99, replies: 99, positive: 99, ats: 99, discarded: 0 },
    ]);
    // Ana's touches this week went mostly to the S1 lot; Bruno sent nothing → his n-1 allocation (none)
    (q.touchesByLot as Mock).mockResolvedValue([{ memberId: "h1", lotWeekId: "w0", sent: 15 }, { memberId: "h1", lotWeekId: "w1", sent: 5 }]);
    const p = await getWeekPanel({ weekId: "w1" }, NOW);
    expect(p.imports).toEqual({ total: 40, fromPreviousLot: 30, fromThisWeek: 5, older: 1, noLot: 4 });
    expect(p.lot).toMatchObject({ weekId: "w0", number: 1, companies: 15, contacts: 40, sent: 80, contactsPerCompany: 2.7, replyRate: { pct: 10 }, positiveRate: { pct: 5 }, contactToAt: { n: 2, d: 40, pct: 5 } });
    const [ana, bruno] = p.hunters!;
    expect(ana).toMatchObject({ sector: "Saúde", cadenceSector: "Varejo", imported: 35 });
    expect(bruno).toMatchObject({ sector: null, cadenceSector: null, imported: 5 });
    expect(db.allocation.findMany.mock.calls.find((c) => c[0].where.OR)![0].where.OR).toEqual([{ memberId: "h1", weekId: "w0" }, { memberId: "h2", weekId: "w0" }]);
  });

  it("a week the LO closed shows its frozen Hunter da Semana (A5e)", async () => {
    (prisma.weekScore.findMany as Mock).mockResolvedValueOnce([{
      weekId: "w1", closedAt: new Date(), pending: 0, config: {}, closedBy: null,
      rows: [{ position: 1, memberId: "h1", m: 2, c: 1, r: 1, a: 0, p: 0, noShows: 0, points: 3.2, rawRate: 1, smoothedRate: 0.86, f: 1.04, nota: 3.3, member: { displayName: "Ana", login: null } }],
    }]);
    (hwMod.getHunterWeek as Mock).mockClear();
    const p = await getWeekPanel({ weekId: "w1" }, NOW);
    expect(hwMod.getHunterWeek).not.toHaveBeenCalled();
    expect(p.hunterOfWeek).toMatchObject({ position: 1, memberId: "h1", score: 3.3 });
  });

  it("rates (Q8) and conversion (Q4, Q9) are cycle-to-date", async () => {
    const p = await getWeekPanel({ weekId: "w1" }, NOW);
    expect(p.rates!.byStep.map((r) => [r.step, r.label, r.sent, r.replies.n, r.positive.pct])).toEqual([[0, "Antes do 1º toque", 0, 1, null], [1, "Conexão", 40, 4, 5], [2, "WhatsApp", 10, 0, 0]]);
    expect(p.rates!.byChannel.map((r) => [r.channel, r.sent, r.replies.pct])).toEqual([["LINKEDIN", 40, 10], ["WHATSAPP", 10, 0]]);
    expect(p.rates!.byTemplate).toEqual([expect.objectContaining({ templateId: "t1", code: "IN01", version: 2, sent: 40 })]);
    expect(p.rates!.unknownOrigin).toBe(2);
    const c = p.conversion!;
    expect(c.bySector.map((r) => [r.label, r.positive, r.ats, r.positiveToAt.pct, r.prospectToAt.pct])).toEqual([["Saúde", 6, 3, 50, 10], ["Varejo", 4, 1, 25, 5]]);
    expect(c.byPersona.map((r) => r.label)).toEqual(["Dono", "Sem persona confirmada"]);
    expect(c.prospectToAt).toEqual({ n: 4, d: 50, pct: 8 });
    expect(c.positiveToAt).toEqual({ n: 4, d: 10, pct: 40 });
    expect(c.top.sector).toMatchObject({ label: "Saúde" });
    expect(c.top.persona).toMatchObject({ label: "Dono" });
  });
});
