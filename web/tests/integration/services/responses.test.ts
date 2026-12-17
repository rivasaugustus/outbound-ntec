import { describe, it, vi, beforeEach, expect, Mock } from "vitest";

vi.mock("@/backend/services/db", () => {
  const m = () => ({ findUnique: vi.fn(), findUniqueOrThrow: vi.fn(), findFirst: vi.fn(), findMany: vi.fn(), create: vi.fn(), createMany: vi.fn(), update: vi.fn(), updateMany: vi.fn(), delete: vi.fn() });
  const db = { approach: m(), contactResponse: m(), resumption: m(), followUpTask: m(), companyProspection: m(), cadenceStep: m(), holiday: m(), orgConfig: m(), $transaction: vi.fn() };
  db.$transaction.mockImplementation(async (arg: unknown) => (typeof arg === "function" ? arg(db) : arg));
  return { default: db };
});

import prisma from "@/backend/services/db";
import { createResponse, undoResponse } from "@/backend/services/responses";
import { actOnResumption, createResumption, listDueResumptions } from "@/backend/services/resumptions";
import { closeConversation, createFollowUp, listConversations, listFollowUps, reopenConversation, updateFollowUp } from "@/backend/services/conversations";

const db = prisma as unknown as Record<string, Record<string, Mock>>;
const D = (ymd: string) => new Date(`${ymd}T00:00:00.000Z`);
// Tuesday 13/10/2026, noon in São Paulo
const NOW = new Date("2026-10-13T15:00:00.000Z");
const me = { memberId: "ana" };
const STEPS = [
  { step: 1, label: "LinkedIn 1", channel: "LINKEDIN", offsetBusinessDays: 0, active: true },
  { step: 2, label: "WhatsApp 1", channel: "WHATSAPP", offsetBusinessDays: 1, active: true },
  { step: 3, label: "LinkedIn 2", channel: "LINKEDIN", offsetBusinessDays: 1, active: true },
];
const touch = (step: number, sentOn: string, round = 1) => ({ id: `t${step}`, step, round, sentOn: D(sentOn), skipped: false, createdAt: D(sentOn) });
const approach = (o: object = {}) => ({
  id: "a1", memberId: "ana", status: "IN_CADENCE", currentRound: 1, cadenceStartOn: D("2026-10-09"), closeReason: null, companyProspectionId: "p1",
  contact: { noWhatsapp: false, personaId: null, personaSuggestedId: null, company: { sectorId: "saude", subsectorId: null } },
  touches: [touch(1, "2026-10-09"), touch(2, "2026-10-12")], resumptions: [], ...o,
});
const pending = { id: "r1", resumeOn: D("2026-10-20"), startedRound: null, resumedAt: null };

beforeEach(() => {
  vi.clearAllMocks();
  db.cadenceStep.findMany.mockResolvedValue(STEPS);
  db.holiday.findMany.mockResolvedValue([]);
  db.orgConfig.findUnique.mockResolvedValue({ timezone: "America/Sao_Paulo" });
  db.contactResponse.create.mockImplementation(async ({ data }: { data: object }) => ({ id: "resp", ...data }));
  db.resumption.updateMany.mockResolvedValue({ count: 1 });
  db.approach.updateMany.mockResolvedValue({ count: 1 });
});

describe("createResponse", () => {
  it("positive → CONVERSATION; stamps round + origin step, extends the lock, resolves a pending retomada", async () => {
    db.approach.findUnique.mockResolvedValue(approach({ resumptions: [pending] }));
    const r = await createResponse({ approachId: "a1", kind: "POSITIVE", respondedOn: "2026-10-13", originStep: 2 }, me, NOW);
    expect(db.contactResponse.create.mock.calls[0][0].data).toEqual({ approachId: "a1", round: 1, kind: "POSITIVE", respondedOn: D("2026-10-13"), originStep: 2, registeredAt: NOW });
    expect(db.approach.update).toHaveBeenCalledWith({ where: { id: "a1" }, data: { status: "CONVERSATION", closedAt: null, closeReason: null } });
    expect(db.companyProspection.update).toHaveBeenCalledWith({ where: { id: "p1" }, data: { lastActivityAt: NOW } });
    expect(db.resumption.updateMany).toHaveBeenCalledWith({ where: { id: "r1", resumedAt: null }, data: { resumedAt: NOW } });
    expect(r).toMatchObject({ status: "CONVERSATION", resolvedResumption: "r1" });
  });
  it("negative → DONE (NEGATIVE_REPLY); a reply after the cadence finished, or before the first touch (0), is accepted", async () => {
    db.approach.findUnique.mockResolvedValue(approach({ status: "DONE", closeReason: "CADENCE_FINISHED" }));
    await createResponse({ approachId: "a1", kind: "NEGATIVE", respondedOn: "2026-10-13", originStep: 0 }, me, NOW);
    expect(db.approach.update).toHaveBeenCalledWith({ where: { id: "a1" }, data: { status: "DONE", closedAt: NOW, closeReason: "NEGATIVE_REPLY" } });
  });
  it("refuses: closed otherwise, future date (org timezone), unsent step, before its touch, another hunter; duplicate → 409", async () => {
    const call = (o: object = {}, a: object = {}) => {
      db.approach.findUnique.mockResolvedValue(approach(a));
      return createResponse({ approachId: "a1", kind: "POSITIVE", respondedOn: "2026-10-13", originStep: 2, ...o }, me, NOW);
    };
    await expect(call({}, { status: "CONVERSATION" })).rejects.toMatchObject({ status: 409 });
    await expect(call({}, { status: "DONE", closeReason: "NEGATIVE_REPLY" })).rejects.toMatchObject({ status: 409 });
    await expect(call({ respondedOn: "2026-10-14" })).rejects.toMatchObject({ status: 400, message: "A data da resposta não pode ser depois de hoje" });
    await expect(call({ originStep: 3 })).rejects.toMatchObject({ status: 400, message: "Esse toque não foi enviado nesta rodada" });
    await expect(call({ respondedOn: "2026-10-09" })).rejects.toMatchObject({ status: 400, message: "A resposta não pode ser antes do toque em que veio" });
    await expect(call({}, { memberId: "bia" })).rejects.toMatchObject({ status: 403 });
    db.contactResponse.create.mockRejectedValue(Object.assign(new Error("dup"), { code: "P2002" }));
    await expect(call()).rejects.toMatchObject({ status: 409, message: "Este contato já tem resposta nesta rodada" });
  });
});

describe("undoResponse", () => {
  const resp = (o: object = {}, a: object = {}) => ({ id: "resp", round: 1, kind: "POSITIVE", registeredAt: NOW, approach: { ...approach({ status: "CONVERSATION", ...a }), _count: { followUps: 0 } }, ...o });
  it("same day, untouched: back to what the cadence says (in cadence, or finished)", async () => {
    db.contactResponse.findUnique.mockResolvedValue(resp());
    expect(await undoResponse("resp", me, NOW)).toEqual({ undone: "resp", status: "IN_CADENCE" });
    expect(db.contactResponse.delete).toHaveBeenCalledWith({ where: { id: "resp" } });
    db.contactResponse.findUnique.mockResolvedValue(resp({ kind: "NEGATIVE" }, { status: "DONE", closeReason: "NEGATIVE_REPLY", touches: [touch(1, "2026-10-09"), touch(2, "2026-10-12"), touch(3, "2026-10-13")] }));
    expect((await undoResponse("resp", me, NOW)).status).toBe("DONE");
    expect(db.approach.update).toHaveBeenLastCalledWith({ where: { id: "a1" }, data: { status: "DONE", closedAt: NOW, closeReason: "CADENCE_FINISHED" } });
  });
  it("a retomada the reply resolved is pending again (paused stays paused, B4c); not if another is pending", async () => {
    db.contactResponse.findUnique.mockResolvedValue(resp());
    db.resumption.findFirst.mockResolvedValue(null);
    await undoResponse("resp", me, NOW);
    expect(db.resumption.updateMany).toHaveBeenCalledWith({ where: { approachId: "a1", resumedAt: NOW, startedRound: null }, data: { resumedAt: null } });
    db.resumption.updateMany.mockClear();
    db.resumption.findFirst.mockResolvedValue({ id: "r2" });
    await undoResponse("resp", me, NOW);
    expect(db.resumption.updateMany).not.toHaveBeenCalled();
  });
  it("refuses another day, a changed status and follow-ups already created", async () => {
    db.contactResponse.findUnique.mockResolvedValue(resp({ registeredAt: new Date("2026-10-12T15:00:00.000Z") }));
    await expect(undoResponse("resp", me, NOW)).rejects.toMatchObject({ status: 409, message: "Só dá para desfazer uma resposta no mesmo dia" });
    db.contactResponse.findUnique.mockResolvedValue(resp({}, { status: "DONE", closeReason: "CONVERSATION_CLOSED" }));
    await expect(undoResponse("resp", me, NOW)).rejects.toMatchObject({ status: 409 });
    db.contactResponse.findUnique.mockResolvedValue(resp({}, { status: "AT_BOOKED" }));
    await expect(undoResponse("resp", me, NOW)).rejects.toMatchObject({ status: 409, message: "Este contato já tem AT marcada: a resposta não pode ser desfeita" });
    db.contactResponse.findUnique.mockResolvedValue({ ...resp(), approach: { ...resp().approach, _count: { followUps: 1 } } });
    await expect(undoResponse("resp", me, NOW)).rejects.toMatchObject({ status: 409, message: "Apague os follow-ups antes de desfazer a resposta" });
  });
});

describe("retomadas", () => {
  it("schedule: new one, or moves the pending one; not before today; not on a closed approach", async () => {
    db.resumption.create.mockResolvedValue({ id: "r1" });
    db.approach.findUnique.mockResolvedValue(approach());
    expect(await createResumption({ approachId: "a1", resumeOn: "2026-10-20", reason: "férias" }, me, NOW)).toMatchObject({ updated: false });
    expect(db.resumption.create).toHaveBeenCalledWith(expect.objectContaining({ data: { approachId: "a1", resumeOn: D("2026-10-20"), reason: "férias" } }));
    db.approach.findUnique.mockResolvedValue(approach({ resumptions: [pending] }));
    expect(await createResumption({ approachId: "a1", resumeOn: "2026-10-27" }, me, NOW)).toMatchObject({ updated: true });
    expect(db.resumption.update).toHaveBeenCalledWith(expect.objectContaining({ where: { id: "r1" }, data: { resumeOn: D("2026-10-27"), reason: null } }));
    await expect(createResumption({ approachId: "a1", resumeOn: "2026-10-12" }, me, NOW)).rejects.toMatchObject({ status: 400 });
    for (const status of ["CONVERSATION", "AT_BOOKED", "WAITING"]) {
      db.approach.findUnique.mockResolvedValue(approach({ status }));
      await expect(createResumption({ approachId: "a1", resumeOn: "2026-10-20" }, me, NOW)).rejects.toMatchObject({ status: 409 });
    }
  });
  it("schedule out of the cadence: closed for any reason or discarded; restart puts it back in cadence", async () => {
    db.resumption.create.mockResolvedValue({ id: "r1" });
    for (const [status, closeReason] of [["DONE", "NEGATIVE_REPLY"], ["DONE", "CONVERSATION_CLOSED"], ["DONE", "CLOSED_BY_HUNTER"], ["DISCARDED", "DISCARDED"]]) {
      db.approach.findUnique.mockResolvedValue(approach({ status, closeReason }));
      expect(await createResumption({ approachId: "a1", resumeOn: "2026-10-20" }, me, NOW)).toMatchObject({ updated: false });
    }
    db.resumption.findUnique.mockResolvedValue({ id: "r1", resumedAt: null, approach: approach({ status: "DONE", closeReason: "NEGATIVE_REPLY", resumptions: [pending] }) });
    expect(await actOnResumption("r1", { action: "restart" }, me, NOW)).toEqual({ action: "restart", round: 2 });
    expect(db.approach.update).toHaveBeenCalledWith({ where: { id: "a1" }, data: { status: "IN_CADENCE", currentRound: 2, closedAt: null, closeReason: null } });
  });
  it("list: due by today, resumable approaches only, most overdue first, last touch label", async () => {
    const row = (id: string, name: string, resumeOn: string) => ({
      id, resumeOn: D(resumeOn), reason: null, createdAt: NOW,
      approach: { id: `a-${id}`, currentRound: 1, status: "IN_CADENCE", touches: [{ step: 2, round: 1, sentOn: D("2026-10-01") }], contact: { id: "c", name, jobTitle: "", headline: "", phone: null, company: null, persona: null, personaSuggested: null } },
    });
    db.resumption.findMany.mockResolvedValue([row("x", "Bruno", "2026-10-13"), row("y", "Ana", "2026-10-10")]);
    const { today, items } = await listDueResumptions("ana", NOW);
    expect(today).toBe("2026-10-13");
    expect(db.resumption.findMany.mock.calls[0][0].where).toEqual({
      resumedAt: null, resumeOn: { lte: D("2026-10-13") },
      approach: { memberId: "ana", status: { in: ["IN_CADENCE", "DONE", "DISCARDED"] } },
    });
    expect(items.map((i) => [i.id, i.lateDays])).toEqual([["y", 3], ["x", 0]]);
    expect(items[0].lastTouch).toEqual({ step: 2, round: 1, label: "WhatsApp 1", sentOn: "2026-10-01" });
  });
  it("restart: round 2 in cadence (also from a finished cadence), startedRound + resumedAt together", async () => {
    db.resumption.findUnique.mockResolvedValue({ id: "r1", resumedAt: null, approach: approach({ status: "DONE", closeReason: "CADENCE_FINISHED", resumptions: [pending] }) });
    expect(await actOnResumption("r1", { action: "restart" }, me, NOW)).toEqual({ action: "restart", round: 2 });
    expect(db.resumption.updateMany).toHaveBeenCalledWith({ where: { id: "r1", resumedAt: null }, data: { resumedAt: NOW, startedRound: 2 } });
    expect(db.approach.update).toHaveBeenCalledWith({ where: { id: "a1" }, data: { status: "IN_CADENCE", currentRound: 2, closedAt: null, closeReason: null } });
  });
  it("close: CLOSED_BY_HUNTER mid-cadence; keeps CADENCE_FINISHED; double click → 409; resolved → 409", async () => {
    db.resumption.findUnique.mockResolvedValue({ id: "r1", resumedAt: null, approach: approach({ resumptions: [pending] }) });
    await actOnResumption("r1", { action: "close" }, me, NOW);
    expect(db.approach.update).toHaveBeenCalledWith({ where: { id: "a1" }, data: { status: "DONE", closedAt: NOW, closeReason: "CLOSED_BY_HUNTER" } });
    db.approach.update.mockClear();
    db.resumption.findUnique.mockResolvedValue({ id: "r1", resumedAt: null, approach: approach({ status: "DONE", closeReason: "CADENCE_FINISHED" }) });
    await actOnResumption("r1", { action: "close" }, me, NOW);
    expect(db.approach.update).not.toHaveBeenCalled();
    db.resumption.updateMany.mockResolvedValue({ count: 0 });
    await expect(actOnResumption("r1", { action: "close" }, me, NOW)).rejects.toMatchObject({ status: 409 });
    db.resumption.findUnique.mockResolvedValue({ id: "r1", resumedAt: NOW, approach: approach() });
    await expect(actOnResumption("r1", { action: "restart" }, me, NOW)).rejects.toMatchObject({ status: 409, message: "Esta retomada já foi resolvida" });
  });
  it("reopen (undo a close, same day): pending again; CLOSED_BY_HUNTER back in cadence; restart/reply/other day refused", async () => {
    const before = new Date(NOW.getTime() - 86_400_000);
    const closed = (o: object = {}, a: object = {}) => ({ id: "r1", resumedAt: NOW, startedRound: null, approach: { ...approach({ status: "DONE", closeReason: "CLOSED_BY_HUNTER", ...a }), closedAt: NOW, ...a }, ...o });
    db.resumption.findUnique.mockResolvedValue(closed());
    expect(await actOnResumption("r1", { action: "reopen" }, me, NOW)).toEqual({ action: "reopen", reopened: true });
    expect(db.resumption.updateMany).toHaveBeenCalledWith({ where: { id: "r1", resumedAt: { not: null } }, data: { resumedAt: null } });
    expect(db.approach.update).toHaveBeenCalledWith({ where: { id: "a1" }, data: { status: "IN_CADENCE", closedAt: null, closeReason: null } });
    db.approach.update.mockClear();
    db.resumption.findUnique.mockResolvedValue(closed({}, { closeReason: "CADENCE_FINISHED", closedAt: before }));
    expect(await actOnResumption("r1", { action: "reopen" }, me, NOW)).toEqual({ action: "reopen", reopened: false });
    expect(db.approach.update).not.toHaveBeenCalled();
    // already closed before the retomada (negative reply, an earlier "Encerrar"): only the retomada comes back
    for (const closeReason of ["NEGATIVE_REPLY", "CLOSED_BY_HUNTER"]) {
      db.resumption.findUnique.mockResolvedValue(closed({}, { closeReason, closedAt: before }));
      expect(await actOnResumption("r1", { action: "reopen" }, me, NOW)).toEqual({ action: "reopen", reopened: false });
    }
    expect(db.approach.update).not.toHaveBeenCalled();
    // a negative reply resolved it (closedAt = resumedAt): not an "Encerrar"
    db.resumption.findUnique.mockResolvedValue(closed({}, { closeReason: "NEGATIVE_REPLY" }));
    await expect(actOnResumption("r1", { action: "reopen" }, me, NOW)).rejects.toMatchObject({ status: 409 });
    db.resumption.findUnique.mockResolvedValue(closed({ startedRound: 2 }, { status: "IN_CADENCE", closeReason: null }));
    await expect(actOnResumption("r1", { action: "reopen" }, me, NOW)).rejects.toMatchObject({ status: 409 });
    db.resumption.findUnique.mockResolvedValue(closed({}, { status: "CONVERSATION", closeReason: null }));
    await expect(actOnResumption("r1", { action: "reopen" }, me, NOW)).rejects.toMatchObject({ status: 409 });
    const yesterday = new Date("2026-10-12T15:00:00.000Z");
    db.resumption.findUnique.mockResolvedValue(closed({ resumedAt: yesterday }, { closedAt: yesterday }));
    await expect(actOnResumption("r1", { action: "reopen" }, me, NOW)).rejects.toMatchObject({ status: 409, message: "Só dá para desfazer no mesmo dia" });
    db.resumption.findUnique.mockResolvedValue(closed());
    db.resumption.updateMany.mockRejectedValue(Object.assign(new Error("dup"), { code: "P2002" }));
    await expect(actOnResumption("r1", { action: "reopen" }, me, NOW)).rejects.toMatchObject({ status: 409, message: "Este contato já tem outra retomada marcada" });
  });
  it("reschedule: new date, not before today", async () => {
    db.resumption.findUnique.mockResolvedValue({ id: "r1", resumedAt: null, approach: approach() });
    await actOnResumption("r1", { action: "reschedule", resumeOn: "2026-10-30" }, me, NOW);
    expect(db.resumption.update).toHaveBeenCalledWith(expect.objectContaining({ where: { id: "r1" }, data: { resumeOn: D("2026-10-30") } }));
    await expect(actOnResumption("r1", { action: "reschedule", resumeOn: "2026-10-01" }, me, NOW)).rejects.toMatchObject({ status: 400 });
  });
});

describe("conversations and follow-ups", () => {
  const task = (id: string, dueOn: string) => ({ id, approachId: "a1", title: "Mandar horários", dueOn: D(dueOn), doneAt: null, createdAt: NOW });
  const conv = (id: string, name: string, followUps: object[]) => ({
    id, currentRound: 1, responses: [{ round: 1, respondedOn: D("2026-10-12"), originStep: 2 }], followUps,
    contact: { id: "c", name, jobTitle: "", headline: "", phone: null, company: null, persona: null, personaSuggested: { id: "p", label: "Owner" } },
  });
  it("list: without follow-up first, then by due date; late flagged; reply 'via' the step", async () => {
    db.approach.findMany.mockImplementation(async ({ where }: { where: { status: string } }) =>
      where.status === "CONVERSATION" ? [conv("a", "Ana", [task("f1", "2026-10-15")]), conv("b", "Bruno", []), conv("c", "Carla", [task("f2", "2026-10-12")])] : []);
    const r = await listConversations("ana", NOW);
    expect(r.items.map((i) => i.approachId)).toEqual(["b", "c", "a"]);
    expect(r.items[1].nextFollowUp).toMatchObject({ dueOn: "2026-10-12", late: true });
    expect(r.items[0].response).toEqual({ respondedOn: "2026-10-12", originStep: 2, via: "WhatsApp 1" });
    expect(r.lateFollowUps).toBe(1);
  });
  it("AT marcada column: scheduled or met in the last 14 days, next meeting first", async () => {
    const at = (id: string, when: string, status = "SCHEDULED") => ({ id, status, scheduledCurrent: new Date(when) });
    db.approach.findMany.mockImplementation(async ({ where }: { where: { status: string } }) => where.status === "CONVERSATION" ? [] : [
      { id: "x", contact: { name: "Xavier", company: { name: "Acme" } }, ats: [at("at2", "2026-10-20T13:00:00Z")] },
      { id: "y", contact: { name: "Yara", company: null }, ats: [at("at1", "2026-10-10T13:00:00Z", "DONE")] },
    ]);
    const r = await listConversations("ana", NOW);
    const call = db.approach.findMany.mock.calls.find((c) => c[0].where.status === "AT_BOOKED")![0];
    expect(call.where).toMatchObject({ memberId: "ana", ats: { some: { OR: [{ status: "SCHEDULED" }, { scheduledCurrent: { gte: new Date(NOW.getTime() - 14 * 86_400_000) } }] } } });
    expect(r.booked.map((b) => [b.approachId, b.company, b.at.status])).toEqual([["y", null, "DONE"], ["x", "Acme", "SCHEDULED"]]);
    expect(r.items).toEqual([]);
  });
  it("close: only from CONVERSATION", async () => {
    db.approach.findUnique.mockResolvedValue({ id: "a1", memberId: "ana", status: "CONVERSATION" });
    await closeConversation("a1", me, NOW);
    expect(db.approach.updateMany).toHaveBeenCalledWith({ where: { id: "a1", status: "CONVERSATION" }, data: { status: "DONE", closedAt: NOW, closeReason: "CONVERSATION_CLOSED" } });
    db.approach.updateMany.mockResolvedValue({ count: 0 });
    await expect(closeConversation("a1", me, NOW)).rejects.toMatchObject({ status: 409 });
  });
  it("reopen a closed conversation: same day only", async () => {
    db.approach.findUnique.mockResolvedValue({ id: "a1", memberId: "ana", status: "DONE", closeReason: "CONVERSATION_CLOSED", closedAt: NOW });
    expect(await reopenConversation("a1", me, NOW)).toEqual({ reopened: "a1" });
    expect(db.approach.updateMany).toHaveBeenCalledWith({ where: { id: "a1", status: "DONE", closeReason: "CONVERSATION_CLOSED" }, data: { status: "CONVERSATION", closedAt: null, closeReason: null } });
    db.approach.findUnique.mockResolvedValue({ id: "a1", memberId: "ana", status: "DONE", closeReason: "CONVERSATION_CLOSED", closedAt: new Date("2026-10-12T15:00:00.000Z") });
    await expect(reopenConversation("a1", me, NOW)).rejects.toMatchObject({ status: 409 });
    db.approach.findUnique.mockResolvedValue({ id: "a1", memberId: "ana", status: "DONE", closeReason: "NEGATIVE_REPLY", closedAt: NOW });
    await expect(reopenConversation("a1", me, NOW)).rejects.toMatchObject({ status: 409 });
  });
  it("follow-ups: create only in conversation; done stamps doneAt (kept on a second tick); list scopes", async () => {
    db.approach.findUnique.mockResolvedValue({ memberId: "ana", status: "CONVERSATION" });
    db.followUpTask.create.mockResolvedValue(task("f1", "2026-10-15"));
    await createFollowUp({ approachId: "a1", title: "Mandar horários", dueOn: "2026-10-15" }, me, NOW);
    expect(db.followUpTask.create.mock.calls[0][0].data).toEqual({ approachId: "a1", memberId: "ana", title: "Mandar horários", dueOn: D("2026-10-15") });
    db.approach.findUnique.mockResolvedValue({ memberId: "ana", status: "IN_CADENCE" });
    await expect(createFollowUp({ approachId: "a1", title: "x", dueOn: "2026-10-15" }, me, NOW)).rejects.toMatchObject({ status: 409 });

    const before = new Date("2026-10-12T10:00:00.000Z");
    db.followUpTask.findUnique.mockResolvedValue({ id: "f1", memberId: "ana", doneAt: before });
    db.followUpTask.update.mockResolvedValue(task("f1", "2026-10-15"));
    await updateFollowUp("f1", { done: true }, me, NOW);
    expect(db.followUpTask.update.mock.calls[0][0].data).toMatchObject({ doneAt: before });
    db.followUpTask.findUnique.mockResolvedValue({ id: "f1", memberId: "bia", doneAt: null });
    await expect(updateFollowUp("f1", { done: true }, me, NOW)).rejects.toMatchObject({ status: 403 });

    db.followUpTask.findMany.mockResolvedValue([]);
    await listFollowUps(me, undefined, NOW);
    expect(db.followUpTask.findMany.mock.calls[0][0].where).toEqual({ memberId: "ana", doneAt: null, approach: { status: "CONVERSATION" } });
  });
});
