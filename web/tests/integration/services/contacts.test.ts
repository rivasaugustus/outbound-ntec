import { describe, it, vi, beforeEach, expect, Mock } from "vitest";

vi.mock("@/backend/services/db", () => {
  const m = () => ({ findUnique: vi.fn(), findUniqueOrThrow: vi.fn(), findFirst: vi.fn(), findMany: vi.fn(), count: vi.fn(), update: vi.fn(), updateMany: vi.fn() });
  const db = { approach: m(), contact: m(), companyProspection: m(), companyBlock: m(), orgConfig: m(), cadenceStep: m(), holiday: m(), $transaction: vi.fn() };
  db.$transaction.mockImplementation(async (arg: unknown) => (typeof arg === "function" ? arg(db) : arg));
  return { default: db };
});

import prisma from "@/backend/services/db";
import { discardContacts, getContactDetail, listContacts, restoreContacts, startCadence, updateContact } from "@/backend/services/contacts";
import { scopeWhere, toItem } from "@/backend/services/contacts/list";

const db = prisma as unknown as Record<string, Record<string, Mock>>;
const hunter = { memberId: "ana", cycleId: "c26", leader: false };
const leader = { memberId: "lo", cycleId: "c26", leader: true };
beforeEach(() => {
  vi.clearAllMocks();
  db.orgConfig.findUnique.mockResolvedValue({ companyBlockDays: 90 });
  db.companyBlock.findFirst.mockResolvedValue(null);
});

describe("scope (B4)", () => {
  it("hunters see only their own; leadership sees all or one hunter", () => {
    expect(scopeWhere({}, hunter)).toEqual({ memberId: "ana", cycleId: "c26" });
    expect(() => scopeWhere({ memberId: "bia" }, hunter)).toThrow(/liderança/);
    expect(scopeWhere({}, leader)).toEqual({ cycleId: "c26" });
    expect(scopeWhere({ memberId: "bia", cycleId: "c25" }, leader)).toEqual({ memberId: "bia", cycleId: "c25" });
  });
});

describe("list items", () => {
  const row = (contact: object) => ({
    id: "a", status: "WAITING", currentRound: 1, connectedOn: null, cadenceStartOn: null, importedAt: new Date(), week: null, member: { id: "ana", displayName: "Ana" }, touches: [], responses: [], resumptions: [],
    contact: { id: "c", name: "Thiago", jobTitle: "", headline: "", phone: null, noWhatsapp: false, company: null, persona: null, personaSuggested: { id: "p", label: "Owner da Operação" }, ...contact },
  });
  it("persona falls back to the suggestion (\"sugerida\") and flags missing data", () => {
    const it1 = toItem(row({}) as never);
    expect(it1.contact.persona).toEqual({ id: "p", label: "Owner da Operação" });
    expect(it1.contact.personaConfirmed).toBe(false);
    expect(it1.flags).toEqual(["sem empresa", "sem cargo", "sem telefone"]);
    expect(toItem(row({ noWhatsapp: true, jobTitle: "CEO", company: { id: "x" } }) as never).flags).toEqual([]);
  });

  it("paginates and filters (pending company = no company)", async () => {
    db.approach.count.mockResolvedValue(120);
    db.approach.findMany.mockResolvedValue([]);
    const r = await listContacts({ page: 2, pageSize: 50, pending: "company", response: "NONE" }, hunter);
    expect(r).toEqual({ total: 120, page: 2, pageSize: 50, items: [] });
    const args = db.approach.findMany.mock.calls[0][0];
    expect(args.skip).toBe(50);
    expect(args.where.AND).toEqual(expect.arrayContaining([{ responses: { none: {} } }, { contact: { companyId: null } }]));
  });

  it("in-cadence rows carry the next touch from the cadence engine (Próximo envio) and the due step of each track", async () => {
    vi.useFakeTimers({ now: new Date("2026-10-13T15:00:00.000Z"), toFake: ["Date"] });
    db.orgConfig.findUnique.mockResolvedValue({ timezone: "America/Sao_Paulo", companyBlockDays: 90 });
    db.cadenceStep.findMany.mockResolvedValue([
      { step: 1, label: "LinkedIn 1", channel: "LINKEDIN", offsetBusinessDays: 0, active: true },
      { step: 2, label: "WhatsApp 1", channel: "WHATSAPP", offsetBusinessDays: 1, active: true },
      { step: 3, label: "LinkedIn 2", channel: "LINKEDIN", offsetBusinessDays: 1, active: true },
    ]);
    db.holiday.findMany.mockResolvedValue([]);
    db.approach.count.mockResolvedValue(2);
    const base = { member: { id: "ana", displayName: "Ana" }, week: null, connectedOn: null, importedAt: new Date(), touches: [], responses: [], resumptions: [], contact: { company: null, persona: null, personaSuggested: null, jobTitle: "x", phone: "1", noWhatsapp: false } };
    db.approach.findMany
      .mockResolvedValueOnce([{ ...base, id: "a1", status: "IN_CADENCE", currentRound: 1, cadenceStartOn: new Date("2026-10-09") }, { ...base, id: "a2", status: "WAITING", currentRound: 1, cadenceStartOn: null }])
      .mockResolvedValueOnce([{ id: "a1", memberId: "ana", status: "IN_CADENCE", currentRound: 1, cadenceStartOn: new Date("2026-10-09"), closeReason: null, companyProspectionId: null, contact: { noWhatsapp: false }, touches: [{ id: "t", step: 1, round: 1, sentOn: new Date("2026-10-08"), skipped: false, createdAt: new Date("2026-10-08") }], resumptions: [] }]);
    const r = await listContacts({ page: 1, pageSize: 50 }, hunter);
    expect(db.approach.findMany.mock.calls[1][0].where).toEqual({ id: { in: ["a1"] } });
    // LinkedIn 1 sent 08/10: LinkedIn 2 planned 12/10 (late, the main track's); WhatsApp 1 planned 09/10, never late (B10b)
    expect(r.items[0].next).toMatchObject({ step: 3, label: "LinkedIn 2", plannedOn: "2026-10-12", late: true });
    expect(r.items[0].dueSteps).toEqual([{ step: 3, late: true }, { step: 2, late: false }]);
    expect(r.items[1].next).toBeNull();
    expect(r.items[1].dueSteps).toEqual([]);
    vi.useRealTimers();
  });

  it("a pending retomada pauses it: no Próximo envio (A3c)", async () => {
    vi.useFakeTimers({ now: new Date("2026-10-13T15:00:00.000Z"), toFake: ["Date"] });
    db.orgConfig.findUnique.mockResolvedValue({ timezone: "America/Sao_Paulo", companyBlockDays: 90 });
    db.cadenceStep.findMany.mockResolvedValue([{ step: 1, label: "LinkedIn 1", channel: "LINKEDIN", offsetBusinessDays: 0, active: true }]);
    db.holiday.findMany.mockResolvedValue([]);
    db.approach.count.mockResolvedValue(1);
    const base = { member: { id: "ana", displayName: "Ana" }, week: null, connectedOn: null, importedAt: new Date(), touches: [], responses: [], resumptions: [], contact: { company: null, persona: null, personaSuggested: null, jobTitle: "x", phone: "1", noWhatsapp: false } };
    db.approach.findMany
      .mockResolvedValueOnce([{ ...base, id: "a1", status: "IN_CADENCE", currentRound: 1, cadenceStartOn: new Date("2026-10-09") }])
      .mockResolvedValueOnce([{ id: "a1", memberId: "ana", status: "IN_CADENCE", currentRound: 1, cadenceStartOn: new Date("2026-10-09"), closeReason: null, companyProspectionId: null, contact: { noWhatsapp: false }, touches: [], resumptions: [{ id: "r", resumeOn: new Date("2026-10-20"), startedRound: null, resumedAt: null }] }]);
    const r = await listContacts({ page: 1, pageSize: 50 }, hunter);
    expect(r.items[0].next).toBeNull();
    vi.useRealTimers();
  });

  it("hides discarded contacts unless Situação = Descartado", async () => {
    db.approach.count.mockResolvedValue(0);
    db.approach.findMany.mockResolvedValue([]);
    await listContacts({ page: 1, pageSize: 50 }, hunter);
    expect(db.approach.findMany.mock.calls[0][0].where.AND).toContainEqual({ status: { not: "DISCARDED" } });
    await listContacts({ page: 1, pageSize: 50, status: "DISCARDED" }, hunter);
    expect(db.approach.findMany.mock.calls[1][0].where.AND).toContainEqual({ status: "DISCARDED" });
    expect(db.approach.findMany.mock.calls[1][0].where.AND).not.toContainEqual({ status: { not: "DISCARDED" } });
  });
});

describe("contact detail (drawer)", () => {
  const row = (status: string) => ({
    id: "a", status, currentRound: 1, connectedOn: null, cadenceStartOn: null, importedAt: new Date(), week: null, member: { id: "ana", displayName: "Ana" }, touches: [], responses: [], resumptions: [],
    contact: { id: "c", name: "Thiago", jobTitle: "CEO", headline: "", phone: "1", noWhatsapp: false, company: null, persona: null, personaSuggested: null },
  });
  const history = (closeReason: string | null) => ({ closeReason, cycle: { code: "26.2" }, touches: [], responses: [], resumptions: [], followUps: [] });
  const load = (status: string, closeReason: string | null = null) => {
    db.approach.findUnique.mockResolvedValue({ id: "a", memberId: "ana", contactId: "c", status, cadenceStartOn: null });
    db.approach.findUniqueOrThrow.mockResolvedValueOnce(row(status)).mockResolvedValueOnce(history(closeReason));
    db.approach.findMany.mockResolvedValue([]);
    db.cadenceStep.findMany.mockResolvedValue([]);
    db.holiday.findMany.mockResolvedValue([]);
    db.orgConfig.findUnique.mockResolvedValue({ timezone: "America/Sao_Paulo" });
  };
  // Saturday 05/12/2026 01:00 UTC = Friday 04/12 22:00 in São Paulo
  const NOW = new Date("2026-12-05T01:00:00.000Z");

  it("carries the server's today, in the org timezone (B4c)", async () => {
    load("WAITING");
    expect((await getContactDetail("a", hunter, NOW)).today).toBe("2026-12-04");
  });

  it("canReply: its own hunter, waiting / in cadence / cadence finished only", async () => {
    for (const [status, reason, want] of [["WAITING", null, true], ["DONE", "CADENCE_FINISHED", true], ["DONE", "CLOSED_BY_HUNTER", false], ["CONVERSATION", null, false]] as const) {
      load(status, reason);
      expect((await getContactDetail("a", hunter, NOW)).canReply).toBe(want);
    }
    load("WAITING");
    expect((await getContactDetail("a", leader, NOW)).canReply).toBe(false);
  });
});

describe("updateContact", () => {
  beforeEach(() => {
    db.approach.findUniqueOrThrow.mockResolvedValue({ contact: { company: null, persona: null, personaSuggested: null }, responses: [], resumptions: [], touches: [] });
    db.approach.findMany.mockResolvedValue([]);
  });

  it("another hunter can't edit; leadership can", async () => {
    db.approach.findUnique.mockResolvedValue({ id: "a", memberId: "bia", contactId: "c", status: "IN_CADENCE", cadenceStartOn: new Date() });
    await expect(updateContact("a", { phone: "1" }, hunter)).rejects.toMatchObject({ status: 403 });
    await updateContact("a", { phone: "1" }, leader);
    expect(db.contact.update).toHaveBeenCalledWith({ where: { id: "c" }, data: { phone: "1" } });
  });

  it("giving a company to a 'sem empresa' contact starts its cadence and links the prospection", async () => {
    const NOW = new Date("2026-12-01T02:00:00Z"); // still 30/11 in São Paulo
    db.approach.findUnique.mockResolvedValue({ id: "a", memberId: "ana", contactId: "c", status: "WAITING", cadenceStartOn: null });
    db.companyProspection.findFirst.mockImplementation(({ where }: { where: { memberId: unknown } }) => Promise.resolve(where.memberId === "ana" ? { id: "p1" } : null));
    await updateContact("a", { companyId: "acme", name: "Thiago  Rocha" }, hunter, NOW);
    expect(db.contact.update).toHaveBeenCalledWith({ where: { id: "c" }, data: { name: "Thiago  Rocha", nameKey: "thiago rocha", companyId: "acme" } });
    expect(db.approach.update).toHaveBeenCalledWith({ where: { id: "a" }, data: { status: "IN_CADENCE", cadenceStartOn: new Date("2026-11-30T00:00:00.000Z"), companyProspectionId: "p1" } });
    expect(db.companyProspection.update).toHaveBeenCalledWith({ where: { id: "p1" }, data: { lastActivityAt: NOW } });
  });

  it("refuses a company that isn't the hunter's or is blocked", async () => {
    db.approach.findUnique.mockResolvedValue({ id: "a", memberId: "ana", contactId: "c", status: "WAITING", cadenceStartOn: null });
    db.companyProspection.findFirst.mockResolvedValue(null);
    await expect(updateContact("a", { companyId: "x" }, hunter)).rejects.toMatchObject({ status: 400 });
    db.companyProspection.findFirst.mockResolvedValueOnce({ id: "p1" }).mockResolvedValueOnce({ lastActivityAt: new Date(), member: { displayName: "Bia" } });
    await expect(updateContact("a", { companyId: "x" }, hunter)).rejects.toMatchObject({ status: 409, message: expect.stringContaining("Bia") });
  });
});

describe("updateContact and sem WhatsApp", () => {
  it("toggling noWhatsapp or changing the phone (call steps, B11b) reconciles the cadence; other edits don't", async () => {
    db.approach.findUnique.mockResolvedValue({ id: "a", memberId: "ana", contactId: "c", status: "IN_CADENCE", cadenceStartOn: new Date() });
    db.approach.findUniqueOrThrow.mockResolvedValue({ contact: { company: null, persona: null, personaSuggested: null }, responses: [], resumptions: [], touches: [], status: "WAITING" });
    db.cadenceStep.findMany.mockResolvedValue([]);
    db.holiday.findMany.mockResolvedValue([]);
    db.approach.findMany.mockResolvedValue([]);
    const reconciled = expect.objectContaining({ where: expect.objectContaining({ contactId: "c", OR: expect.any(Array) }) });
    await updateContact("a", { jobTitle: "CEO" }, hunter);
    expect(db.approach.findMany).not.toHaveBeenCalledWith(reconciled);
    await updateContact("a", { noWhatsapp: true }, hunter);
    expect(db.approach.findMany).toHaveBeenCalledWith(reconciled);
    db.approach.findMany.mockClear();
    await updateContact("a", { phone: "11987651020" }, hunter);
    expect(db.approach.findMany).toHaveBeenCalledWith(reconciled);
  });
});

describe("discard / restore", () => {
  it("discard only own approaches; restore goes back to cadence or waiting", async () => {
    db.approach.findMany.mockResolvedValue([{ id: "a", memberId: "bia", status: "IN_CADENCE", cadenceStartOn: null }]);
    await expect(discardContacts(["a"], hunter)).rejects.toMatchObject({ status: 403 });
    db.approach.findMany.mockResolvedValue([
      { id: "a", memberId: "ana", status: "DISCARDED", cadenceStartOn: new Date() },
      { id: "b", memberId: "ana", status: "DISCARDED", cadenceStartOn: null },
      { id: "c", memberId: "ana", status: "IN_CADENCE", cadenceStartOn: null },
    ]);
    expect(await restoreContacts(["a", "b", "c"], hunter)).toEqual({ restored: 2 });
    expect(db.approach.update).toHaveBeenCalledWith({ where: { id: "a" }, data: { status: "IN_CADENCE", closedAt: null, closeReason: null } });
    expect(db.approach.update).toHaveBeenCalledWith({ where: { id: "b" }, data: { status: "WAITING", closedAt: null, closeReason: null } });
  });

  it("discards only queue statuses and returns the ids it changed (what undo restores)", async () => {
    db.approach.findMany.mockResolvedValue([
      { id: "a", memberId: "ana", status: "WAITING", cadenceStartOn: null },
      { id: "b", memberId: "ana", status: "IN_CADENCE", cadenceStartOn: new Date() },
      { id: "c", memberId: "ana", status: "DISCARDED", cadenceStartOn: null },
      { id: "d", memberId: "ana", status: "CONVERSATION", cadenceStartOn: new Date() },
    ]);
    expect(await discardContacts(["a", "b", "c", "d"], hunter)).toEqual({ discarded: ["a", "b"], skipped: 2 });
    expect(db.approach.updateMany).toHaveBeenCalledWith(expect.objectContaining({ where: { id: { in: ["a", "b"] }, status: { in: ["WAITING", "IN_CADENCE"] } } }));
  });

  it("nothing discardable: no write", async () => {
    db.approach.findMany.mockResolvedValue([{ id: "d", memberId: "ana", status: "AT_BOOKED", cadenceStartOn: null }]);
    expect(await discardContacts(["d"], hunter)).toEqual({ discarded: [], skipped: 1 });
    expect(db.approach.updateMany).not.toHaveBeenCalled();
  });

  it("404 when an id doesn't exist", async () => {
    db.approach.findMany.mockResolvedValue([]);
    await expect(discardContacts(["a"], hunter)).rejects.toMatchObject({ status: 404 });
  });
});

describe("startCadence (migrated 'aguardando' with a company)", () => {
  const NOW = new Date("2026-12-15T02:00:00Z"); // still 14/12 in São Paulo
  const TODAY = new Date("2026-12-14T00:00:00.000Z");
  const waiting = (id: string, companyId: string | null, companyProspectionId: string | null = null, memberId = "ana") =>
    ({ id, memberId, companyProspectionId, contact: { companyId } });

  it("another hunter's contact: 403, nothing started", async () => {
    db.approach.findMany.mockResolvedValueOnce([{ id: "a", memberId: "bia", status: "WAITING", cadenceStartOn: null }]);
    await expect(startCadence(["a"], hunter, NOW)).rejects.toMatchObject({ status: 403 });
    expect(db.approach.update).not.toHaveBeenCalled();
  });

  it("starts today, keeps the linked prospection or finds the hunter's; skips no company and not waiting", async () => {
    db.approach.findMany
      .mockResolvedValueOnce(["a", "b", "c", "d"].map((id) => ({ id, memberId: "ana", status: id === "d" ? "IN_CADENCE" : "WAITING", cadenceStartOn: null })))
      .mockResolvedValueOnce([waiting("a", "loxam", "p1"), waiting("b", "elo"), waiting("c", null)]);
    db.companyProspection.findFirst.mockImplementation(({ where }: { where: { companyId: string; memberId?: string } }) =>
      Promise.resolve(where.memberId === "ana" && where.companyId === "elo" ? { id: "p2" } : null));
    expect(await startCadence(["a", "b", "c", "d"], hunter, NOW)).toEqual({ started: 2, noCompany: 1, blocked: 0, skipped: 1 });
    expect(db.approach.findMany).toHaveBeenLastCalledWith(expect.objectContaining({ where: { id: { in: ["a", "b", "c", "d"] }, status: "WAITING", cadenceStartOn: null } }));
    expect(db.approach.update).toHaveBeenCalledWith({ where: { id: "a" }, data: { status: "IN_CADENCE", cadenceStartOn: TODAY, companyProspectionId: "p1" } });
    expect(db.approach.update).toHaveBeenCalledWith({ where: { id: "b" }, data: { status: "IN_CADENCE", cadenceStartOn: TODAY, companyProspectionId: "p2" } });
    expect(db.companyProspection.update).toHaveBeenCalledWith({ where: { id: "p2" }, data: { lastActivityAt: NOW } });
    expect(db.approach.update).toHaveBeenCalledTimes(2);
  });

  it("a company that isn't the hunter's or is blocked stays waiting", async () => {
    db.approach.findMany
      .mockResolvedValueOnce([{ id: "a", memberId: "ana", status: "WAITING", cadenceStartOn: null }, { id: "b", memberId: "ana", status: "WAITING", cadenceStartOn: null }])
      .mockResolvedValueOnce([waiting("a", "alheia"), waiting("b", "bloq", "p3")]);
    db.companyProspection.findFirst.mockResolvedValue(null);
    db.companyBlock.findFirst.mockImplementation(({ where }: { where: { companyId: string } }) =>
      Promise.resolve(where.companyId === "bloq" ? { reason: "cliente", until: null } : null));
    expect(await startCadence(["a", "b"], hunter, NOW)).toEqual({ started: 0, noCompany: 1, blocked: 1, skipped: 0 });
    expect(db.approach.update).not.toHaveBeenCalled();
  });
});
