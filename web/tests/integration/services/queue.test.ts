import { describe, it, vi, beforeEach, expect, Mock } from "vitest";

vi.mock("@/backend/services/db", () => {
  const m = () => ({ findUnique: vi.fn(), findUniqueOrThrow: vi.fn(), findFirst: vi.fn(), findMany: vi.fn(), create: vi.fn(), createMany: vi.fn(), update: vi.fn(), updateMany: vi.fn(), delete: vi.fn() });
  const db = { member: m(), approach: m(), touch: m(), companyProspection: m(), cadenceStep: m(), holiday: m(), orgConfig: m(), week: m(), allocation: m(), messageTemplate: m(), $transaction: vi.fn() };
  db.$transaction.mockImplementation(async (arg: unknown) => (typeof arg === "function" ? arg(db) : arg));
  return { default: db };
});

import prisma from "@/backend/services/db";
import { getQueue, loadCadenceContext, markFirstTouchSent, markSent, reconcileCadence, undoTouch } from "@/backend/services/queue";

const db = prisma as unknown as Record<string, Record<string, Mock>>;
const D = (ymd: string) => new Date(`${ymd}T00:00:00.000Z`);
// Tuesday 13/10/2026, noon in São Paulo
const NOW = new Date("2026-10-13T15:00:00.000Z");
const me = { memberId: "ana" };
const STEPS = [
  { step: 1, label: "LinkedIn 1", channel: "LINKEDIN", offsetBusinessDays: 0, active: true },
  { step: 2, label: "WhatsApp 1", channel: "WHATSAPP", offsetBusinessDays: 1, active: true },
  { step: 3, label: "LinkedIn 2", channel: "LINKEDIN", offsetBusinessDays: 1, active: true },
  { step: 4, label: "WhatsApp 2", channel: "WHATSAPP", offsetBusinessDays: 1, active: true },
  { step: 5, label: "LinkedIn 3", channel: "LINKEDIN", offsetBusinessDays: 1, active: true },
];
const touch = (step: number, sentOn: string, round = 1) => ({ id: `t${step}`, step, round, sentOn: D(sentOn), skipped: false, createdAt: D(sentOn) });
const approach = (o: object = {}, contact: object = {}) => ({
  id: "a1", memberId: "ana", status: "IN_CADENCE", currentRound: 1, cadenceStartOn: D("2026-10-09"), closeReason: null, companyProspectionId: "p1",
  contact: { noWhatsapp: false, personaId: null, personaSuggestedId: "op", company: { sectorId: "saude", subsectorId: null }, name: "Leticia", ...contact },
  touches: [touch(1, "2026-10-09")], resumptions: [], ...o,
});

beforeEach(() => {
  vi.clearAllMocks();
  db.cadenceStep.findMany.mockResolvedValue(STEPS);
  db.holiday.findMany.mockResolvedValue([]);
  db.orgConfig.findUnique.mockResolvedValue({ timezone: "America/Sao_Paulo" });
  db.week.findMany.mockResolvedValue([]);
  db.allocation.findMany.mockResolvedValue([]);
  db.messageTemplate.findMany.mockResolvedValue([
    { id: "default2", code: "WT01", version: 1, body: "Oi [FIRST NAME]", step: 2, sectorId: null, personaId: null, experimentVariantId: null },
    { id: "saude2", code: "WT01-saude", version: 2, body: "[SAUDACAO], [FIRST NAME]! Sobre [DOR_DO_SETOR] [NA_EMPRESA], na [DIA_SUGERIDO]?", step: 2, sectorId: "saude", personaId: null, experimentVariantId: null },
  ]);
  db.member.findUniqueOrThrow.mockResolvedValue({ displayName: "Ana Ribeiro", messageName: null, gender: "FEMININO" });
  db.touch.create.mockImplementation(async ({ data }: { data: object }) => ({ id: "new", ...data }));
});

describe("markSent", () => {
  it("A/B: the variant comes from the hunter's allocation in the contact's lot week (company prospected in w0), not this week", async () => {
    db.approach.findUnique.mockResolvedValue(approach({ cycleId: "c1", companyProspection: { weekId: "w0", prospectedOn: D("2026-10-02") } }));
    db.allocation.findMany.mockResolvedValue([{ weekId: "w0", experimentVariantId: "vA" }]);
    db.messageTemplate.findMany.mockResolvedValue([
      { id: "default2", code: "WT01", version: 1, body: "Oi", step: 2, sectorId: null, personaId: null, experimentVariantId: null },
      { id: "a2", code: "WT01-A", version: 1, body: "Oi A", step: 2, sectorId: null, personaId: null, experimentVariantId: "vA" },
    ]);
    await markSent({ approachId: "a1", step: 2 }, me, NOW);
    expect(db.allocation.findMany.mock.calls[0][0].where).toEqual({ weekId: { in: ["w0"] }, memberId: "ana" });
    expect(db.touch.create.mock.calls[0][0].data).toMatchObject({ templateId: "a2" });
  });
  it("A/B: a prospection without weekId takes the week of its cycle that contains the day", async () => {
    db.approach.findUnique.mockResolvedValue(approach({ cycleId: "c1", companyProspection: { weekId: null, prospectedOn: D("2026-10-06") } }));
    db.week.findMany.mockResolvedValue([{ id: "w1", cycleId: "c1", startsOn: D("2026-10-05"), endsOn: D("2026-10-09") }]);
    db.allocation.findMany.mockResolvedValue([{ weekId: "w1", experimentVariantId: "vB" }]);
    db.messageTemplate.findMany.mockResolvedValue([
      { id: "default2", code: "WT01", version: 1, body: "Oi", step: 2, sectorId: null, personaId: null, experimentVariantId: null },
      { id: "b2", code: "WT01-B", version: 1, body: "Oi B", step: 2, sectorId: null, personaId: null, experimentVariantId: "vB" },
    ]);
    await markSent({ approachId: "a1", step: 2 }, me, NOW);
    expect(db.touch.create.mock.calls[0][0].data).toMatchObject({ templateId: "b2" });
  });
  it("writes a due touch: chained plannedOn, template of the sector, company lock extended; WhatsApp is never late (B10b)", async () => {
    db.approach.findUnique.mockResolvedValue(approach());
    const r = await markSent({ approachId: "a1", step: 2 }, me, NOW);
    expect(db.touch.create.mock.calls[0][0].data).toMatchObject({
      approachId: "a1", round: 1, step: 2, channel: "WHATSAPP", plannedOn: D("2026-10-12"), sentOn: D("2026-10-13"), isLate: false, templateId: "saude2",
    });
    expect(db.companyProspection.update).toHaveBeenCalledWith({ where: { id: "p1" }, data: { lastActivityAt: NOW } });
    expect(r.finished).toBe(false);
    // the main track's next is unaffected by the WhatsApp send: LinkedIn 2 from LinkedIn 1 (09/10) + 2
    expect(r.next).toMatchObject({ step: 3, plannedOn: "2026-10-13" });
    expect(db.approach.update).not.toHaveBeenCalled();
  });

  it("refuses another hunter's contact, a step out of order and a contact out of cadence", async () => {
    db.approach.findUnique.mockResolvedValue(approach({ memberId: "bia" }));
    await expect(markSent({ approachId: "a1", step: 2 }, me, NOW)).rejects.toMatchObject({ status: 403 });
    db.approach.findUnique.mockResolvedValue(approach());
    await expect(markSent({ approachId: "a1", step: 4 }, me, NOW)).rejects.toMatchObject({ status: 409, message: "O próximo toque deste contato é LinkedIn 2 ou WhatsApp 1" });
    db.approach.findUnique.mockResolvedValue(approach({ status: "CONVERSATION" }));
    await expect(markSent({ approachId: "a1", step: 2 }, me, NOW)).rejects.toMatchObject({ status: 409 });
  });

  it("the last applicable touch closes the approach (sem WhatsApp skips steps 2 and 4)", async () => {
    db.approach.findUnique.mockResolvedValue(approach({ touches: [touch(1, "2026-10-09"), touch(3, "2026-10-13")] }, { noWhatsapp: true }));
    const r = await markSent({ approachId: "a1", step: 5 }, me, new Date("2026-10-15T15:00:00.000Z"));
    expect(r.finished).toBe(true);
    expect(db.approach.update).toHaveBeenCalledWith({ where: { id: "a1" }, data: { status: "DONE", closedAt: expect.any(Date), closeReason: "CADENCE_FINISHED" } });
  });

  it("double click: the unique key becomes 409", async () => {
    db.approach.findUnique.mockResolvedValue(approach());
    db.touch.create.mockRejectedValue(Object.assign(new Error("dup"), { code: "P2002" }));
    await expect(markSent({ approachId: "a1", step: 2 }, me, NOW)).rejects.toMatchObject({ status: 409, message: "Este toque já foi registrado" });
  });
});

describe("markFirstTouchSent (bulk LinkedIn 1)", () => {
  it("marks only approaches waiting for the first step, in one batched transaction", async () => {
    db.approach.findMany.mockResolvedValue([
      approach({ id: "a1", touches: [] }), approach({ id: "a2" }), approach({ id: "a3", touches: [], companyProspectionId: "p1" }),
    ]);
    expect(await markFirstTouchSent(["a1", "a2", "a3"], me, NOW)).toEqual({ marked: ["a1", "a3"], skipped: 1, step: "LinkedIn 1" });
    expect(db.touch.create).not.toHaveBeenCalled();
    expect(db.touch.createMany).toHaveBeenCalledTimes(1);
    const { data, skipDuplicates } = db.touch.createMany.mock.calls[0][0];
    expect(skipDuplicates).toBe(true);
    expect(data.map((d: { approachId: string }) => d.approachId)).toEqual(["a1", "a3"]);
    expect(data[0]).toMatchObject({ step: 1, plannedOn: D("2026-10-09"), isLate: true });
    // the shared prospection is extended once
    expect(db.companyProspection.updateMany).toHaveBeenCalledWith({ where: { id: { in: ["p1"] } }, data: { lastActivityAt: NOW } });
    expect(db.approach.updateMany).not.toHaveBeenCalled();
  });
  it("404 for an unknown id, 403 for someone else's", async () => {
    db.approach.findMany.mockResolvedValue([]);
    await expect(markFirstTouchSent(["a1"], me, NOW)).rejects.toMatchObject({ status: 404 });
    db.approach.findMany.mockResolvedValue([approach({ memberId: "bia" })]);
    await expect(markFirstTouchSent(["a1"], me, NOW)).rejects.toMatchObject({ status: 403 });
  });
});

describe("undoTouch", () => {
  const t = (o: object, a: object = {}) => ({ id: "t2", step: 2, round: 1, sentOn: D("2026-10-13"), skipped: false, approach: approach({ touches: [touch(1, "2026-10-09"), touch(2, "2026-10-13")], ...a }), ...o });
  it("deletes today's latest touch; reopens a cadence it had finished", async () => {
    db.touch.findUnique.mockResolvedValue(t({}));
    expect(await undoTouch("t2", me, NOW)).toEqual({ undone: "t2", reopened: false });
    expect(db.touch.delete).toHaveBeenCalledWith({ where: { id: "t2" } });
    db.touch.findUnique.mockResolvedValue(t({}, { status: "DONE", closeReason: "CADENCE_FINISHED" }));
    expect(await undoTouch("t2", me, NOW)).toEqual({ undone: "t2", reopened: true });
    expect(db.approach.update).toHaveBeenCalledWith({ where: { id: "a1" }, data: { status: "IN_CADENCE", closedAt: null, closeReason: null } });
  });
  it("refuses another day, an older touch, and a contact that already replied", async () => {
    db.touch.findUnique.mockResolvedValue(t({ sentOn: D("2026-10-12") }));
    await expect(undoTouch("t2", me, NOW)).rejects.toMatchObject({ status: 409, message: "Só dá para desfazer um envio no mesmo dia" });
    // an older touch of the same track
    db.touch.findUnique.mockResolvedValue(t({ id: "t1", step: 1, sentOn: D("2026-10-13") }, { touches: [touch(1, "2026-10-13"), touch(3, "2026-10-13")] }));
    await expect(undoTouch("t1", me, NOW)).rejects.toMatchObject({ status: 409, message: "Só dá para desfazer o último toque do contato" });
    // LinkedIn 1 anchors WhatsApp 1, already sent (B10b)
    db.touch.findUnique.mockResolvedValue(t({ id: "t1", step: 1, sentOn: D("2026-10-13") }, { touches: [touch(1, "2026-10-13"), touch(2, "2026-10-13")] }));
    await expect(undoTouch("t1", me, NOW)).rejects.toMatchObject({ status: 409, message: "Desfaça antes o toque de WhatsApp deste contato" });
    db.touch.findUnique.mockResolvedValue(t({}, { status: "CONVERSATION" }));
    await expect(undoTouch("t2", me, NOW)).rejects.toMatchObject({ status: 409 });
  });
});

describe("getQueue", () => {
  const company = { id: "h", name: "Hospital Santa Aurora", gender: "MASCULINO", sectorId: "saude", subsectorId: null, sector: { pain: "a fila de atendimento", name: "Saúde" }, subsector: null };
  const row = (id: string, name: string, touches: object[], co: object | null = company) => ({ ...approach({ id, touches }, { name, id: `c-${id}`, jobTitle: "Gerente", headline: "", phone: "11987651020", linkedinUrl: "https://linkedin.com/in/x", persona: null, personaSuggested: { id: "op", label: "Owner da Operação" }, company: co }) });
  beforeEach(() => {
    db.approach.findMany.mockResolvedValue([
      row("onTime", "Bruno", [touch(1, "2026-10-12")]), // WhatsApp 1 planned 13/10 (due); LinkedIn 2 14/10
      row("late", "Carla", [touch(1, "2026-10-08")]),   // WhatsApp 1 planned 09/10 (never late); LinkedIn 2 12/10 → late
      row("later", "Ana", [touch(1, "2026-10-13")]),    // WhatsApp 1 planned 14/10 → nothing due today
    ]);
    db.touch.findMany.mockResolvedValue([{ id: "t9", step: 1, round: 1, isLate: false, approach: { id: "later", contact: { name: "Ana" } } }]);
  });
  it("today: due touches (one per track), late first; progress counts done + pending; every cycle (no cycle filter)", async () => {
    const q = await getQueue("ana", undefined, NOW);
    expect(db.approach.findMany.mock.calls[0][0].where).toEqual({ memberId: "ana", status: "IN_CADENCE" });
    if (q.mode !== "today") throw new Error(q.mode);
    expect(q.items.map((i) => [i.approachId, i.step, i.late])).toEqual([["late", 3, true], ["late", 2, false], ["onTime", 2, false]]);
    expect(q.items[0].contact).toMatchObject({ name: "Carla", linkedinUrl: "https://linkedin.com/in/x", persona: { label: "Owner da Operação" }, personaConfirmed: false });
    expect(q.progress).toEqual({ done: 1, pending: 3, late: 1, total: 4 });
    expect(q.withMissingData).toBe(1); // Carla's LinkedIn 2: this fixture has templates for step 2 only
    // the card's company: id, name and sector names
    expect(q.items[0].contact.company).toEqual({ id: "h", name: "Hospital Santa Aurora", sector: "Saúde", subsector: null });
    // the round's track: sent / next / upcoming, for the card and the reply dialog
    expect(q.items[0].track.map((s) => [s.step, s.state, s.sentOn])).toEqual([[1, "sent", "2026-10-08"], [2, "next", null], [3, "next", null], [4, "upcoming", null], [5, "upcoming", null]]);
    expect(q.doneToday).toEqual([{ touchId: "t9", approachId: "later", name: "Ana", step: 1, round: 1, isLate: false }]);
  });
  it("today's items carry the message: same template as the stamp, computed values, manual fields, missing data", async () => {
    // LinkedIn 1 sent 12/10: only WhatsApp 1 is due today
    db.approach.findMany.mockResolvedValue([row("late", "Carla", [touch(1, "2026-10-12")]), row("noCo", "Davi", [touch(1, "2026-10-12")], null)]);
    const q = await getQueue("ana", undefined, NOW);
    if (q.mode !== "today") throw new Error(q.mode);
    const [withCo, noCo] = q.items;
    expect(withCo.message).toMatchObject({ templateId: "saude2", code: "WT01-saude", manual: ["[DIA_SUGERIDO]"], missing: [] });
    expect(withCo.message?.values).toMatchObject({ "[FIRST NAME]": "Carla", "[NA_EMPRESA]": "no Hospital Santa Aurora", "[DOR_DO_SETOR]": "a fila de atendimento", "[SAUDACAO]": "Boa tarde" }); // 12:00 in São Paulo
    // no company: falls back to the default text (sector templates don't apply); the company is still missing (old app rule)
    expect(noCo.message).toMatchObject({ templateId: "default2", missing: ["[EMPRESA]"] });
    expect(q.withMissingData).toBe(1);
  });
  it("a subsector's pain overrides its sector's; a missing pain is reported", async () => {
    db.approach.findMany.mockResolvedValue([
      row("sub", "Carla", [touch(1, "2026-10-12")], { ...company, subsectorId: "hosp", subsector: { pain: "leitos sem controle" } }),
      row("none", "Davi", [touch(1, "2026-10-12")], { ...company, sector: { pain: null } }),
    ]);
    const q = await getQueue("ana", undefined, NOW);
    if (q.mode !== "today") throw new Error(q.mode);
    expect(q.items.find((i) => i.approachId === "sub")?.message?.values["[DOR_DO_SETOR]"]).toBe("leitos sem controle");
    expect(q.items.find((i) => i.approachId === "none")?.message?.missing).toEqual(["[DOR_DO_SETOR]"]);
    expect(q.withMissingData).toBe(1);
  });
  it("a future day forecasts by step; a past day shows what was sent", async () => {
    const f = await getQueue("ana", "2026-10-14", NOW);
    // 14/10: Bruno WhatsApp 1 + LinkedIn 2, Carla both, Ana WhatsApp 1
    expect(f).toMatchObject({ mode: "forecast", total: 5 });
    const h = await getQueue("ana", "2026-10-09", NOW);
    expect(h).toMatchObject({ mode: "history", sent: 1, late: 0 });
    expect(db.touch.findMany).toHaveBeenLastCalledWith(expect.objectContaining({ where: { sentOn: D("2026-10-09"), skipped: false, approach: { memberId: "ana" } } }));
  });
  it("400 without a person record", async () => {
    await expect(getQueue(null, undefined, NOW)).rejects.toMatchObject({ status: 400 });
  });
});

describe("a pending retomada pauses the cadence (A3c)", () => {
  const paused = { resumptions: [{ id: "r1", resumeOn: D("2026-11-03"), startedRound: null, resumedAt: null }] };
  it("mark sent: 409 naming the date; bulk LinkedIn 1 skips it", async () => {
    db.approach.findUnique.mockResolvedValue(approach(paused));
    await expect(markSent({ approachId: "a1", step: 2 }, me, NOW)).rejects.toMatchObject({ status: 409, message: "Este contato tem retomada marcada para 03/11" });
    db.approach.findMany.mockResolvedValue([approach({ id: "a2", touches: [], ...paused })]);
    expect(await markFirstTouchSent(["a2"], me, NOW)).toMatchObject({ marked: [], skipped: 1 });
  });
  it("the queue leaves it out; a resolved retomada that started round 2 doesn't pause", async () => {
    const company = { id: "h", name: "H", gender: "MASCULINO", sectorId: "saude", subsectorId: null, sector: { pain: null, name: "Saúde" }, subsector: null };
    const c = { name: "Carla", id: "c", jobTitle: "", headline: "", phone: null, persona: null, personaSuggested: null, company };
    db.touch.findMany.mockResolvedValue([]);
    db.approach.findMany.mockResolvedValue([
      approach({ id: "paused", ...paused }, c),
      // round 2 restarted on 13/10: LinkedIn 1 due today
      approach({ id: "r2", currentRound: 2, resumptions: [{ id: "r0", resumeOn: D("2026-10-13"), startedRound: 2, resumedAt: NOW }] }, c),
    ]);
    const q = await getQueue("ana", undefined, NOW);
    if (q.mode !== "today") throw new Error(q.mode);
    expect(q.items.map((i) => [i.approachId, i.round, i.step])).toEqual([["r2", 2, 1]]);
  });
});

describe("reconcileCadence (sem WhatsApp toggled)", () => {
  it("closes an in-cadence approach left with only WhatsApp steps, reopens the edited one when they apply again", async () => {
    const ctx = await loadCadenceContext(new Date("2026-10-15T15:00:00.000Z"));
    // LinkedIn 1, 2 and 3 sent; only WhatsApp 1 and 2 left
    const linkedinDone = [touch(1, "2026-10-09"), touch(3, "2026-10-13"), touch(5, "2026-10-15")];
    db.approach.findMany.mockResolvedValueOnce([approach({ touches: linkedinDone }, { noWhatsapp: true })]);
    await reconcileCadence(db as never, "c1", "a1", ctx, NOW);
    expect(db.approach.update).toHaveBeenCalledWith({ where: { id: "a1" }, data: { status: "DONE", closedAt: NOW, closeReason: "CADENCE_FINISHED" } });
    expect(db.approach.findMany.mock.calls[0][0].where).toEqual({ contactId: "c1", OR: [{ status: "IN_CADENCE" }, { id: "a1", status: "DONE", closeReason: "CADENCE_FINISHED" }] });

    db.approach.update.mockClear();
    db.approach.findMany.mockResolvedValueOnce([approach({ status: "DONE", closeReason: "CADENCE_FINISHED", touches: linkedinDone }, { noWhatsapp: false })]);
    await reconcileCadence(db as never, "c1", "a1", ctx, NOW);
    expect(db.approach.update).toHaveBeenCalledWith({ where: { id: "a1" }, data: { status: "IN_CADENCE", closedAt: null, closeReason: null } });
  });
  it("leaves an approach with steps still to do alone", async () => {
    const ctx = await loadCadenceContext(NOW);
    db.approach.findMany.mockResolvedValueOnce([approach({}, { noWhatsapp: true })]);
    await reconcileCadence(db as never, "c1", "a1", ctx, NOW);
    expect(db.approach.update).not.toHaveBeenCalled();
  });
});
