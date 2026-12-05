import { describe, it, vi, beforeEach, expect, Mock } from "vitest";

vi.mock("@/backend/services/db", () => {
  const m = () => ({ findUnique: vi.fn(), findUniqueOrThrow: vi.fn(), findFirst: vi.fn(), findMany: vi.fn(), count: vi.fn(), create: vi.fn(), createMany: vi.fn(), update: vi.fn(), updateMany: vi.fn(), deleteMany: vi.fn() });
  const db = { at: m(), atEvent: m(), atPipedriveActivity: m(), approach: m(), member: m(), cycle: m(), orgConfig: m(), contactResponse: m(), resumption: m(), companyProspection: m(), cadenceStep: m(), holiday: m(), pipedriveStage: m(), $transaction: vi.fn(), $queryRaw: vi.fn() };
  db.$transaction.mockImplementation(async (arg: unknown) => (typeof arg === "function" ? arg(db) : arg));
  return { default: db };
});

import prisma from "@/backend/services/db";
import { countReconciliation, getAt, handleSkill, listAts, reconcileAt, setAtHunter } from "@/backend/services/ats";
import { memberByLogin } from "@/backend/services/ats/shared";
import { lerPedido, type Pedido } from "@/lib/outbound/ats-skill";

const db = prisma as unknown as Record<string, Record<string, Mock>>;
const D = (ymd: string) => new Date(`${ymd}T00:00:00.000Z`);
// Wednesday 18/11/2026, 14:19 in São Paulo
const NOW = new Date("2026-11-18T17:19:00.000Z");
const pedido = (b: object) => (lerPedido(b) as { pedido: Pedido }).pedido;
const MARCAR = { acao: "marcar", card: 94413, hunter: "@mariana.altali", cn: "leonardo.blanco", canal: "Whatsapp", empresa: "Perplan Incorporações", prospect: "Lucas Verdolini", agendada: "2026-11-20 15:00", tasks: { at: 160626, tp1: 160624 } };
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

describe("skill: marcar", () => {
  it("new card: AT + BOOKED event + tasks; linked to the hunter's approach (AT_BOOKED, positive reply, lock) → 201", async () => {
    const r = await handleSkill(pedido(MARCAR), NOW);
    expect(r).toEqual({ status: 201, corpo: { ok: true, ja_existia: false, card: 94413, hunter_com_conta: true, contato_ligado: true } });
    expect(db.at.create.mock.calls[0][0].data).toMatchObject({
      origin: "SKILL", bookedAt: NOW, hunterId: "mari", cnId: "leo", hunterRaw: "mariana.altali", cycleId: "c26", channelRaw: "WhatsApp",
      scheduledOriginal: new Date("2026-11-20T18:00:00.000Z"), prospectNameRaw: "Lucas Verdolini", pipedriveDealId: 94413,
    });
    expect(db.atEvent.create.mock.calls[0][0].data).toMatchObject({ atId: "at1", type: "BOOKED", occurredAt: NOW, newScheduledFor: new Date("2026-11-20T18:00:00.000Z"), origin: "SKILL" });
    expect(db.atPipedriveActivity.createMany.mock.calls[0][0].data).toEqual([{ atId: "at1", kind: "at", activityId: 160626 }, { atId: "at1", kind: "tp1", activityId: 160624 }]);
    expect(db.contactResponse.create.mock.calls[0][0].data).toEqual({ approachId: "ap1", round: 1, kind: "POSITIVE", respondedOn: D("2026-11-18"), originStep: 2, registeredAt: NOW });
    expect(db.approach.update).toHaveBeenCalledWith({ where: { id: "ap1" }, data: { status: "AT_BOOKED", closedAt: null, closeReason: null } });
    expect(db.companyProspection.update).toHaveBeenCalledWith({ where: { id: "p1" }, data: { lastActivityAt: NOW } });
    expect(db.at.update).toHaveBeenCalledWith({ where: { id: "at1" }, data: { approachId: "ap1", contactId: "c1", hunterId: "mari" } });
  });

  it("a round that already has a reply gets none; a pending retomada is resolved", async () => {
    db.approach.findUnique.mockResolvedValue(approach({ status: "CONVERSATION", responses: [{ round: 1 }], resumptions: [{ id: "r1", resumeOn: D("2026-11-30"), startedRound: null, resumedAt: null }] }));
    await handleSkill(pedido(MARCAR), NOW);
    expect(db.contactResponse.create).not.toHaveBeenCalled();
    expect(db.resumption.updateMany).toHaveBeenCalledWith({ where: { id: "r1", resumedAt: null }, data: { resumedAt: NOW } });
  });

  it("unknown hunter or no matching contact → queue (not linked), login kept", async () => {
    const r = await handleSkill(pedido({ ...MARCAR, hunter: "fulano" }), NOW);
    expect(r.corpo).toMatchObject({ hunter_com_conta: false, contato_ligado: false });
    expect(db.at.create.mock.calls[0][0].data).toMatchObject({ hunterId: null, hunterRaw: "fulano" });
    expect(db.approach.update).not.toHaveBeenCalled();
    db.approach.findMany.mockResolvedValue([{ id: "ap1", memberId: "mari", cycleId: "c25", contact: { name: "Outra Pessoa", company: null } }]);
    expect((await handleSkill(pedido(MARCAR), NOW)).corpo).toMatchObject({ hunter_com_conta: true, contato_ligado: false });
  });

  it("idempotent: an existing card, or a race on the unique card → 200 ja_existia", async () => {
    db.at.findUnique.mockResolvedValueOnce({ id: "at1" });
    expect(await handleSkill(pedido(MARCAR), NOW)).toEqual({ status: 200, corpo: { ok: true, ja_existia: true, card: 94413 } });
    expect(db.at.create).not.toHaveBeenCalled();
    db.at.create.mockRejectedValueOnce(Object.assign(new Error("dup"), { code: "P2002" }));
    db.at.findUnique.mockResolvedValueOnce(null).mockResolvedValueOnce({ id: "at1" });
    expect((await handleSkill(pedido(MARCAR), NOW)).status).toBe(200);
  });
  it("another unique clash (a reply recorded at the same moment) is an error, not ja_existia", async () => {
    db.contactResponse.create.mockRejectedValueOnce(Object.assign(new Error("dup"), { code: "P2002" }));
    await expect(handleSkill(pedido(MARCAR), NOW)).rejects.toThrow("dup");
  });
});

describe("skill: remarcar and conferir", () => {
  const REM = { acao: "remarcar", card: 94413, nova: "2026-11-27 10:00", tasks: { at: 170001 } };
  it("unknown card → 404 with the old message", async () => {
    expect(await handleSkill(pedido(REM), NOW)).toEqual({ status: 404, corpo: { ok: false, erro: 'Nenhuma AT com o card 94413 na plataforma. Registre com acao "marcar".' } });
  });
  it("new time: RESCHEDULED with the stable ref, summary refreshed, informed task replaced", async () => {
    db.at.findUnique.mockResolvedValue({ id: "at1" });
    db.at.findUniqueOrThrow.mockResolvedValue({ scheduledCurrent: new Date("2026-11-20T18:00:00Z") });
    const r = await handleSkill(pedido(REM), NOW);
    expect((db as unknown as { $queryRaw: Mock }).$queryRaw).toHaveBeenCalled(); // row lock shared with the Pipedrive sync
    expect(r).toEqual({ status: 200, corpo: { ok: true, ja_registrada: false, card: 94413, horario_anterior: "2026-11-20 15:00", horario_novo: "2026-11-27 10:00" } });
    expect(db.atEvent.create.mock.calls[0][0].data).toMatchObject({ type: "RESCHEDULED", previousScheduledFor: new Date("2026-11-20T18:00:00Z"), newScheduledFor: new Date("2026-11-27T13:00:00Z"), reason: "Ficha de Remarcação", pipedriveRef: "skill:remarcada:94413:2026-11-27T13:00:00.000Z" });
    expect(db.atPipedriveActivity.create).toHaveBeenCalledWith({ data: { atId: "at1", kind: "at", activityId: 170001 } });
    expect(db.at.update).toHaveBeenCalled();
  });
  it("same time again → ja_registrada, no event", async () => {
    db.at.findUnique.mockResolvedValue({ id: "at1" });
    db.at.findUniqueOrThrow.mockResolvedValue({ scheduledCurrent: new Date("2026-11-27T13:00:00Z") });
    expect((await handleSkill(pedido(REM), NOW)).corpo).toEqual({ ok: true, ja_registrada: true, card: 94413, horario: "2026-11-27 10:00" });
    expect(db.atEvent.create).not.toHaveBeenCalled();
  });
  it("conferir: old status names and logins (member's, else what the skill sent)", async () => {
    db.at.findMany.mockResolvedValue([{ pipedriveDealId: 94413, companyNameRaw: "Perplan", prospectNameRaw: "Lucas Verdolini", hunterRaw: "x", cnRaw: "leo.b", channelRaw: "WhatsApp", status: "DONE", scheduledCurrent: new Date("2026-11-20T18:00:00Z"), hunter: { login: "mariana.altali" }, cn: null, pipedriveActivities: [{ kind: "at", activityId: 1 }] }]);
    const r = await handleSkill(pedido({ acao: "conferir", prospect: "lucas verdolini", empresa: "Perplan Incorporações" }), NOW);
    expect(r.corpo).toEqual({ ok: true, ats: [{ card: 94413, empresa: "Perplan", prospect: "Lucas Verdolini", mesma_empresa: true, hunter: "mariana.altali", cn: "leo.b", canal: "WhatsApp", status: "realizada", agendada_atual: "2026-11-20 15:00", tasks: { at: 1, tp1: null, tp3: null, tp4: null } }] });
  });
});

describe("hunter by login", () => {
  it("login, then alias / name with dots as spaces, then e-mail prefix; ambiguous → null", async () => {
    expect(await memberByLogin("mariana.altali")).toEqual({ id: "mari", login: "mariana.altali" });
    db.member.findMany.mockResolvedValue([{ id: "s", login: null, email: "sophia.l@x", aliases: ["Sophia Labadaseea"], displayName: "Sophia L." }, { id: "b", login: null, email: "bruno@x", aliases: [], displayName: "Bruno" }]);
    expect(await memberByLogin("sophia.labadaseea")).toEqual({ id: "s", login: null });
    expect(await memberByLogin("bruno")).toEqual({ id: "b", login: null });
    expect(await memberByLogin("ninguem")).toBeNull();
    expect(await memberByLogin(null)).toBeNull();
  });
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
    await expect(reconcileAt("at1", "ap1", "lo", NOW)).rejects.toMatchObject({ status: 409, message: "Esta AT já está vinculada" });
  });
  it("set hunter: queue only", async () => {
    db.at.updateMany.mockResolvedValue({ count: 1 });
    expect(await setAtHunter("at1", "mari")).toEqual({ id: "at1", hunterId: "mari" });
    db.at.updateMany.mockResolvedValue({ count: 0 });
    db.at.findUnique.mockResolvedValue({ id: "at1" });
    await expect(setAtHunter("at1", "mari")).rejects.toMatchObject({ status: 409 });
  });
});

describe("list and detail scope", () => {
  it("hunters see their own; another hunter's → 403; leadership filters freely", async () => {
    db.at.findMany.mockResolvedValue([]);
    await listAts({}, { memberId: "mari", leader: false });
    expect(db.at.findMany.mock.calls[0][0].where).toEqual({ hunterId: "mari" });
    await expect(listAts({ memberId: "bia" }, { memberId: "mari", leader: false })).rejects.toMatchObject({ status: 403 });
    await listAts({ memberId: "bia", queue: true, status: "NO_SHOW" }, { memberId: "lo", leader: true });
    expect(db.at.findMany.mock.calls[1][0].where).toEqual({ hunterId: "bia", approachId: null, status: "NO_SHOW" });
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
  expect(db.at.count).toHaveBeenCalledWith({ where: { approachId: null } });
});
