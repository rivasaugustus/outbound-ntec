import { describe, it, vi, beforeEach, expect, Mock } from "vitest";

vi.mock("@/backend/services/db", () => {
  const m = () => ({ findUnique: vi.fn(), findUniqueOrThrow: vi.fn(), findFirst: vi.fn(), findMany: vi.fn(), count: vi.fn(), create: vi.fn(), createMany: vi.fn(), update: vi.fn(), updateMany: vi.fn(), deleteMany: vi.fn() });
  const db = { at: m(), atEvent: m(), atPipedriveActivity: m(), approach: m(), member: m(), cycle: m(), orgConfig: m(), contactResponse: m(), resumption: m(), companyProspection: m(), cadenceStep: m(), holiday: m(), pipedriveStage: m(), $transaction: vi.fn(), $queryRaw: vi.fn() };
  db.$transaction.mockImplementation(async (arg: unknown) => (typeof arg === "function" ? arg(db) : arg));
  return { default: db };
});

import prisma from "@/backend/services/db";
import { countReconciliation, getAt, listAts, markAtExternal, reconcileAt, setAtHunter } from "@/backend/services/ats";

const db = prisma as unknown as Record<string, Record<string, Mock>>;
const D = (ymd: string) => new Date(`${ymd}T00:00:00.000Z`);
// Wednesday 18/11/2026, 14:19 in São Paulo
const NOW = new Date("2026-11-18T17:19:00.000Z");
const approach = (o: object = {}) => ({
  id: "ap1", memberId: "mari", contactId: "c1", status: "IN_CADENCE", currentRound: 1, cadenceStartOn: D("2026-11-09"), closeReason: null, companyProspectionId: "p1",
  contact: { noWhatsapp: false }, touches: [{ id: "t1", step: 1, round: 1, sentOn: D("2026-11-09"), skipped: false, createdAt: D("2026-11-09") }, { id: "t2", step: 2, round: 1, sentOn: D("2026-11-10"), skipped: false, createdAt: D("2026-11-10") }],
  resumptions: [], responses: [], ...o,
});

beforeEach(() => {
  vi.clearAllMocks();
  db.orgConfig.findUnique.mockResolvedValue({ timezone: "America/Sao_Paulo" });
  db.cadenceStep.findMany.mockResolvedValue([]);
  db.holiday.findMany.mockResolvedValue([]);
  db.pipedriveStage.findMany.mockResolvedValue([{ stageId: 108, name: "AT Diag. Agendada" }]);
  db.cycle.findFirst.mockResolvedValue({ id: "c26" });
  db.member.findUnique.mockImplementation(async ({ where }: { where: { login?: string; id?: string } }) =>
    where.login === "mariana.altali" ? { id: "mari", login: "mariana.altali" } : where.login === "leonardo.blanco" ? { id: "leo", login: "leonardo.blanco" } : where.id ? { id: where.id } : null);
  db.member.findMany.mockResolvedValue([]);
  db.at.findUnique.mockResolvedValue(null);
  db.at.create.mockResolvedValue({ id: "at1" });
  db.atEvent.findMany.mockResolvedValue([]);
  db.approach.findMany.mockResolvedValue([{ id: "ap1", memberId: "mari", cycleId: "c25", contact: { name: "Lucas Verdolini", company: { name: "Perplan" } } }]);
  db.approach.findUnique.mockResolvedValue(approach());
});

describe("reconciliation (B16)", () => {
  it("link: in the queue only; stamps reconciledAt/By; discarded approach refused", async () => {
    db.at.updateMany.mockResolvedValue({ count: 1 });
    expect(await reconcileAt("at1", "ap1", "lo", NOW)).toEqual({ reconciled: "at1", approachId: "ap1" });
    expect(db.at.update).toHaveBeenLastCalledWith({ where: { id: "at1" }, data: { approachId: "ap1", contactId: "c1", hunterId: "mari", reconciledAt: NOW, reconciledById: "lo" } });
    db.approach.findUnique.mockResolvedValue(approach({ status: "DISCARDED" }));
    await expect(reconcileAt("at1", "ap1", "lo", NOW)).rejects.toMatchObject({ status: 409 });
    db.at.updateMany.mockResolvedValue({ count: 0 });
    db.at.findUnique.mockResolvedValue({ id: "at1" });
    await expect(reconcileAt("at1", "ap1", "lo", NOW)).rejects.toMatchObject({ status: 409, message: "Esta AT já saiu da fila de conciliação" });
  });
  it("set hunter: queue only", async () => {
    db.at.updateMany.mockResolvedValue({ count: 1 });
    expect(await setAtHunter("at1", "mari")).toEqual({ id: "at1", hunterId: "mari" });
    db.at.updateMany.mockResolvedValue({ count: 0 });
    db.at.findUnique.mockResolvedValue({ id: "at1" });
    await expect(setAtHunter("at1", "mari")).rejects.toMatchObject({ status: 409 });
  });
  it("indicação / e-mail (B16a): leaves the queue without an approach, only with a hunter", async () => {
    db.at.updateMany.mockResolvedValue({ count: 1 });
    expect(await markAtExternal("at1", "REFERRAL", "lo", NOW)).toEqual({ id: "at1", externalSource: "REFERRAL" });
    expect(db.at.updateMany).toHaveBeenLastCalledWith({
      where: { id: "at1", approachId: null, externalSource: null, hunterId: { not: null } },
      data: { externalSource: "REFERRAL", reconciledAt: NOW, reconciledById: "lo" },
    });
    db.at.updateMany.mockResolvedValue({ count: 0 });
    db.at.findUnique.mockResolvedValue({ hunterId: null, approachId: null, externalSource: null });
    await expect(markAtExternal("at1", "EMAIL", "lo", NOW)).rejects.toMatchObject({ status: 400, message: "Defina o hunter antes: a AT conta para ele" });
    db.at.findUnique.mockResolvedValue({ hunterId: "mari", approachId: null, externalSource: "EMAIL" });
    await expect(markAtExternal("at1", "REFERRAL", "lo", NOW)).rejects.toMatchObject({ status: 409 });
    db.at.findUnique.mockResolvedValue(null);
    await expect(markAtExternal("at1", "REFERRAL", "lo", NOW)).rejects.toMatchObject({ status: 404 });
  });
});

describe("list and detail scope", () => {
  it("hunters see their own; another hunter's → 403; leadership filters freely", async () => {
    db.at.findMany.mockResolvedValue([]);
    await listAts({}, { memberId: "mari", leader: false });
    expect(db.at.findMany.mock.calls[0][0].where).toEqual({ hunterId: "mari" });
    await expect(listAts({ memberId: "bia" }, { memberId: "mari", leader: false })).rejects.toMatchObject({ status: 403 });
    await listAts({ memberId: "bia", queue: true, status: "NO_SHOW" }, { memberId: "lo", leader: true });
    expect(db.at.findMany.mock.calls[1][0].where).toEqual({ hunterId: "bia", approachId: null, externalSource: null, status: "NO_SHOW" });
    db.at.findUnique.mockResolvedValue({ id: "at1", hunter: { id: "bia", displayName: "Bia" }, approachId: "x", _count: { events: 0 }, events: [], pipedriveActivities: [] });
    await expect(getAt("at1", { memberId: "mari", leader: false })).rejects.toMatchObject({ status: 403 });
  });

  const row = (o: object) => ({ id: "a", status: "SCHEDULED", approachId: "ap", pipedriveStageId: null, hunter: null, _count: { events: 0 }, ...o });
  const CYCLE = { id: "c26", code: "26.2", name: "Ciclo 26.2", weeks: [{ id: "w7", number: 7, startsOn: D("2026-11-09"), endsOn: D("2026-11-15") }, { id: "w8", number: 8, startsOn: D("2026-11-16"), endsOn: D("2026-11-22") }] };

  it("week: bookings from 00:00 of the first day to 23:59 of the last day in São Paulo; counts and stage names", async () => {
    db.cycle.findFirst.mockResolvedValue(CYCLE);
    db.at.findMany.mockResolvedValue([
      row({ id: "1", status: "DONE", pipedriveStageId: 108 }), row({ id: "2", status: "NO_SHOW", _count: { events: 2 } }),
      row({ id: "3", approachId: null, pipedriveStageId: 999 }), row({ id: "4", status: "CANCELED" }),
    ]);
    const r = await listAts({ period: "week" }, { memberId: "lo", leader: true }, NOW);
    expect(db.at.findMany.mock.calls[0][0].where).toEqual({ bookedAt: { gte: new Date("2026-11-16T03:00:00Z"), lt: new Date("2026-11-23T03:00:00Z") } });
    expect(r.period).toMatchObject({ kind: "week", cycle: { code: "26.2" }, week: { number: 8 } });
    expect(r.today).toBe("2026-11-18");
    expect(r.counts).toEqual({ booked: 4, done: 1, noShow: 1, canceled: 1, rescheduled: 1, inQueue: 1 });
    expect(r.items.map((a) => a.stageName)).toEqual(["AT Diag. Agendada", null, "etapa 999", null]);
  });
  it("the header's cycle and week win over the active cycle and today", async () => {
    db.at.findMany.mockResolvedValue([]);
    db.cycle.findUnique.mockResolvedValue(CYCLE);
    const r = await listAts({ period: "week", cycleId: "c26", weekId: "w7" }, { memberId: "lo", leader: true }, NOW);
    expect(db.cycle.findUnique.mock.calls[0][0].where).toEqual({ id: "c26" });
    expect(r.period).toMatchObject({ kind: "week", week: { number: 7 } });
    expect(db.at.findMany.mock.calls[0][0].where).toEqual({ bookedAt: { gte: new Date("2026-11-09T03:00:00Z"), lt: new Date("2026-11-16T03:00:00Z") } });
    await listAts({ period: "cycle", cycleId: "c26" }, { memberId: "lo", leader: true }, NOW);
    expect(db.at.findMany.mock.calls[1][0].where).toEqual({ cycleId: "c26" });
  });
  it("cycle, or week with no week containing today → the whole active cycle; no active cycle → nothing", async () => {
    db.at.findMany.mockResolvedValue([]);
    db.cycle.findFirst.mockResolvedValue({ ...CYCLE, weeks: [] });
    expect((await listAts({ period: "week" }, { memberId: "lo", leader: true }, NOW)).period).toMatchObject({ kind: "cycle", week: null });
    expect(db.at.findMany.mock.calls[0][0].where).toEqual({ cycleId: "c26" });
    db.cycle.findFirst.mockResolvedValue(null);
    expect((await listAts({ period: "cycle" }, { memberId: "mari", leader: false }, NOW)).period).toBeNull();
    expect(db.at.findMany.mock.calls[1][0].where).toEqual({ hunterId: "mari", id: { in: [] } });
  });
});

describe("listAts meeting (CN agenda, B6c)", () => {
  it("this / next calendar week by meeting time, soonest first; hunters keep their own scope", async () => {
    db.at.findMany.mockResolvedValue([]);
    const r = await listAts({ meeting: "this" }, { memberId: "lo", leader: true }, NOW);
    expect(r.meetingWeek).toEqual({ monday: "2026-11-16", sunday: "2026-11-22" });
    expect(db.at.findMany.mock.calls[0][0]).toMatchObject({
      where: { scheduledCurrent: { gte: new Date("2026-11-16T03:00:00Z"), lt: new Date("2026-11-23T03:00:00Z") } },
      orderBy: { scheduledCurrent: "asc" },
    });
    const n = await listAts({ meeting: "next" }, { memberId: "mari", leader: false }, NOW);
    expect(n.meetingWeek).toEqual({ monday: "2026-11-23", sunday: "2026-11-29" });
    expect(db.at.findMany.mock.calls[1][0].where).toEqual({ hunterId: "mari", scheduledCurrent: { gte: new Date("2026-11-23T03:00:00Z"), lt: new Date("2026-11-30T03:00:00Z") } });
  });
  it("not together with period", async () => {
    await expect(listAts({ meeting: "this", period: "week" }, { memberId: "lo", leader: true }, NOW)).rejects.toMatchObject({ status: 400 });
  });
});

it("queue count: ATs without an approach", async () => {
  db.at.count.mockResolvedValue(3);
  expect(await countReconciliation()).toEqual({ total: 3 });
  expect(db.at.count).toHaveBeenCalledWith({ where: { approachId: null, externalSource: null } });
});
