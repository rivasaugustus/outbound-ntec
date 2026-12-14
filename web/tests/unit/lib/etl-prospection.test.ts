import { describe, it, expect } from "vitest";
import { approachStateOf, archiveIfHackathon, responseOf, startWaitingWithCompany, touchesOf, type OldContact } from "../../../scripts/etl-from-old/lib/prospection";
import type { StepDef } from "../../../src/lib/outbound/cadence";

const steps: StepDef[] = [
  { step: 1, label: "LinkedIn 1", channel: "LINKEDIN", offsetBusinessDays: 0, active: true },
  { step: 2, label: "WhatsApp 1", channel: "WHATSAPP", offsetBusinessDays: 1, active: true },
  { step: 3, label: "LinkedIn 2", channel: "LINKEDIN", offsetBusinessDays: 1, active: true },
  { step: 4, label: "WhatsApp 2", channel: "WHATSAPP", offsetBusinessDays: 1, active: true },
  { step: 5, label: "LinkedIn 3", channel: "LINKEDIN", offsetBusinessDays: 1, active: true },
];

const base: OldContact = {
  status: "aguardando", sent: [null, null, null, null, null], step1Date: null, semWhatsapp: false,
  respondeuOn: null, respostaTipo: null, respostaEtapa: null, leadOn: null, atOn: null, hasAtRow: false, updatedOn: "2026-11-20",
};
const c = (o: Partial<OldContact>): OldContact => ({ ...base, ...o });

describe("ETL prospection: status", () => {
  it("maps the plain statuses", () => {
    expect(approachStateOf(c({ status: "aguardando" })).status).toBe("WAITING");
    expect(approachStateOf(c({ status: "em_cadencia" })).status).toBe("IN_CADENCE");
    expect(approachStateOf(c({ status: "concluido" }))).toMatchObject({ status: "DONE", closeReason: "CADENCE_FINISHED" });
    expect(approachStateOf(c({ status: "descartado" }))).toMatchObject({ status: "DISCARDED", closeReason: "DISCARDED" });
  });

  it("puts discard first, then a booked AT, then the reply", () => {
    expect(approachStateOf(c({ status: "descartado", atOn: "2026-11-12" }))).toMatchObject({ status: "DISCARDED", flags: ["descartado com AT"] });
    expect(approachStateOf(c({ status: "em_cadencia", atOn: "2026-11-12" }))).toMatchObject({ status: "AT_BOOKED", closeReason: null });
    expect(approachStateOf(c({ status: "aguardando", hasAtRow: true })).status).toBe("AT_BOOKED");
    expect(approachStateOf(c({ status: "respondeu", respostaTipo: "negativa", respondeuOn: "2026-11-16" }))).toMatchObject({ status: "DONE", closeReason: "NEGATIVE_REPLY" });
    expect(approachStateOf(c({ status: "respondeu", respostaTipo: "positiva", respondeuOn: "2026-11-16" })).status).toBe("CONVERSATION");
    expect(approachStateOf(c({ status: "em_cadencia", leadOn: "2026-11-16" })).status).toBe("CONVERSATION");
  });
});

describe("ETL prospection: closed hackathon archive", () => {
  it("closes open approaches only", () => {
    const st = (o: Partial<OldContact>) => archiveIfHackathon(approachStateOf(c(o)), true);
    expect(st({ status: "aguardando" })).toMatchObject({ status: "DONE", closeReason: "CLOSED_BY_HUNTER" });
    expect(st({ status: "em_cadencia" })).toMatchObject({ status: "DONE", closeReason: "CLOSED_BY_HUNTER" });
    expect(st({ status: "respondeu", respostaTipo: "positiva", respondeuOn: "2026-10-10" })).toMatchObject({ status: "DONE", closeReason: "CONVERSATION_CLOSED" });
    expect(st({ status: "concluido" })).toMatchObject({ status: "DONE", closeReason: "CADENCE_FINISHED" });
    expect(st({ status: "em_cadencia", atOn: "2026-10-10" })).toMatchObject({ status: "AT_BOOKED" });
    expect(archiveIfHackathon(approachStateOf(c({ status: "em_cadencia" })), false).status).toBe("IN_CADENCE");
  });
});

describe("ETL prospection: response", () => {
  it("has none without a reply, lead or AT", () => {
    expect(responseOf(c({ status: "em_cadencia", sent: ["2026-11-10", null, null, null, null] }))).toBeNull();
  });

  it("dates by respondeu_em, then lead, then the last send (undated old replies are positive)", () => {
    expect(responseOf(c({ status: "respondeu", respostaTipo: "negativa", respondeuOn: "2026-11-16", respostaEtapa: 2 })))
      .toEqual({ kind: "NEGATIVE", respondedOn: "2026-11-16", originStep: 2, source: "respondeu_em" });
    expect(responseOf(c({ status: "em_cadencia", leadOn: "2026-11-14", sent: ["2026-11-10", "2026-11-11", null, null, null] })))
      .toEqual({ kind: "POSITIVE", respondedOn: "2026-11-14", originStep: 2, source: "lead_em" });
    expect(responseOf(c({ status: "respondeu", sent: ["2026-10-06", null, "2026-10-08", null, null] })))
      .toEqual({ kind: "POSITIVE", respondedOn: "2026-10-08", originStep: 3, source: "ultimo_envio" });
    expect(responseOf(c({ status: "respondeu" }))).toEqual({ kind: "POSITIVE", respondedOn: "2026-11-20", originStep: 0, source: "atualizado" });
  });

  it("gives a booked AT without a reply a positive reply on the booking day", () => {
    expect(responseOf(c({ status: "em_cadencia", atOn: "2026-11-18", sent: ["2026-11-10", null, null, null, null] })))
      .toEqual({ kind: "POSITIVE", respondedOn: "2026-11-18", originStep: 1, source: "at" });
  });
});

describe("ETL prospection: touches", () => {
  it("has none before the cadence starts", () => {
    expect(touchesOf(c({}), steps, new Set()).touches).toEqual([]);
  });

  it("chains planned dates per track by the real sends; only LinkedIn can be late (B10b)", () => {
    // Mon 11/09 start; WhatsApp 1 planned Tue 11/10, sent Thu 11/12 (never late); LinkedIn 2 planned
    // from LinkedIn 1 (Wed 11/11), sent Fri 11/13 → late
    const { touches } = touchesOf(c({ step1Date: "2026-11-09", sent: ["2026-11-09", "2026-11-12", "2026-11-13", null, null] }), steps, new Set());
    expect(touches.map((t) => [t.step, t.plannedOn, t.sentOn, t.isLate])).toEqual([
      [1, "2026-11-09", "2026-11-09", false],
      [2, "2026-11-10", "2026-11-12", false],
      [3, "2026-11-11", "2026-11-13", true],
    ]);
  });

  it("skips WhatsApp gaps of a sem-WhatsApp contact without rows, other gaps as skipped touches", () => {
    const sw = touchesOf(c({ step1Date: "2026-11-09", semWhatsapp: true, sent: ["2026-11-09", null, "2026-11-11", null, "2026-11-13"] }), steps, new Set());
    expect(sw.touches.map((t) => t.step)).toEqual([1, 3, 5]);
    expect(sw.skippedGaps).toBe(0);
    const gap = touchesOf(c({ step1Date: "2026-11-09", sent: ["2026-11-09", "2026-11-10", null, "2026-11-12", null] }), steps, new Set());
    expect(gap.touches.map((t) => [t.step, t.skipped, t.sentOn])).toEqual([[1, false, "2026-11-09"], [2, false, "2026-11-10"], [3, true, null], [4, false, "2026-11-12"]]);
    expect(gap.skippedGaps).toBe(1);
  });

  it("starts from the earliest send when step 1 and its date are missing", () => {
    const { touches } = touchesOf(c({ sent: [null, "2026-11-10", "2026-11-11", null, null] }), steps, new Set());
    expect(touches.map((t) => [t.step, t.skipped, t.plannedOn])).toEqual([[1, true, "2026-11-10"], [2, false, "2026-11-11"], [3, false, "2026-11-12"]]);
  });

  it("skips holidays when planning", () => {
    const { touches } = touchesOf(c({ step1Date: "2026-11-19", sent: ["2026-11-19", "2026-11-23", null, null, null] }), steps, new Set(["2026-11-20"]));
    expect(touches[1]).toMatchObject({ plannedOn: "2026-11-23", isLate: false });
  });
});

describe("startWaitingWithCompany (old 'aguardando' was already in the LinkedIn 1 queue)", () => {
  const W = { status: "WAITING" as const, closeReason: null, flags: [] };
  it("a waiting contact of the hunter's company starts on the load day", () => {
    expect(startWaitingWithCompany(W, null, true, "2026-12-14")).toEqual({ state: { ...W, status: "IN_CADENCE" }, start: "2026-12-14" });
  });
  it("without the hunter's company, with a start, or not waiting: unchanged", () => {
    expect(startWaitingWithCompany(W, null, false, "2026-12-14")).toEqual({ state: W, start: null });
    expect(startWaitingWithCompany(W, "2026-12-01", true, "2026-12-14")).toEqual({ state: W, start: "2026-12-01" });
    const done = { status: "DONE" as const, closeReason: "CLOSED_BY_HUNTER" as const, flags: [] };
    expect(startWaitingWithCompany(done, null, true, "2026-12-14").state).toBe(done);
  });
});
