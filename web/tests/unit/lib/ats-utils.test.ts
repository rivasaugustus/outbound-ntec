import { describe, it, expect } from "vitest";
import { cnOf, dayOf, eventRow, hunterOf, meetingOf, periodTitle, prospectOf, stripOf, wasLabel } from "@/frontend/(user-protected)/ats/_utils/ats";
import type { AtEvent } from "@/frontend/(user-protected)/ats/actions/ats";

const ev = (o: Partial<AtEvent>): AtEvent => ({
  id: "e", type: "BOOKED", occurredAt: "2026-11-18T17:19:00.000Z", previousScheduledFor: null, newScheduledFor: null, reason: null, author: null,
  origin: "SKILL", pipedriveStageId: null, stageName: null, ...o,
});

describe("ATs screen helpers", () => {
  it("times in São Paulo, even late at night (UTC is already the next day)", () => {
    expect(meetingOf("2026-11-28T12:30:00.000Z")).toBe("28/11 às 09:30");
    expect(dayOf("2026-11-23T02:30:00.000Z")).toBe("22/11");
  });
  it("'era' only when moved; prospect and people fall back to what the skill sent", () => {
    expect(wasLabel({ reschedules: 1, scheduledOriginal: "2026-11-25T18:00:00.000Z" })).toBe("era 25/11");
    expect(wasLabel({ reschedules: 0, scheduledOriginal: "2026-11-25T18:00:00.000Z" })).toBeNull();
    expect(prospectOf({ contact: null, prospectNameRaw: "Pedro Antunes", companyNameRaw: null })).toEqual({ name: "Pedro Antunes", company: "sem empresa" });
    expect(prospectOf({ contact: { id: "c", name: "Pedro A.", company: { id: "x", name: "Mercado Central" } }, prospectNameRaw: "p", companyNameRaw: "m" })).toEqual({ name: "Pedro A.", company: "Mercado Central" });
    expect(hunterOf({ hunter: null, hunterRaw: "ana.r" })).toBe("@ana.r");
    expect(hunterOf({ hunter: null, hunterRaw: null })).toBeNull();
    expect(cnOf({ cn: { id: "h", displayName: "Helena Costa" }, cnRaw: "x" })).toBe("Helena Costa");
  });
  it("period title and strip (no-show alert only when there is one)", () => {
    const cycle = { id: "c", code: "26.2", name: "Ciclo 26.2" };
    expect(periodTitle({ kind: "week", cycle, week: { number: 8, startsOn: "2026-11-16T00:00:00.000Z", endsOn: "2026-11-22T00:00:00.000Z" } })).toBe("S08 · 16/11 a 22/11");
    expect(periodTitle({ kind: "cycle", cycle, week: null })).toBe("Ciclo 26.2");
    expect(periodTitle(null)).toBe("Nenhum ciclo ativo");
    const s = stripOf({ booked: 9, done: 2, noShow: 1, canceled: 1, rescheduled: 1, inQueue: 1 });
    expect(s.map((x) => x.value)).toEqual([9, 2, 1, 1, 1]);
    expect(s[2].alert).toBe(true);
    expect(stripOf({ booked: 0, done: 0, noShow: 0, canceled: 0, rescheduled: 0, inQueue: 0 })[2].alert).toBe(false);
  });
  it("every event type has a row: reason and origin in the note, stage names", () => {
    expect(eventRow(ev({ newScheduledFor: "2026-11-20T18:00:00.000Z" }))).toMatchObject({ title: "Marcada para 20/11 às 15:00", note: "pela skill", tone: "li" });
    expect(eventRow(ev({ type: "RESCHEDULED", previousScheduledFor: "2026-11-20T18:00:00.000Z", newScheduledFor: "2026-11-27T13:00:00.000Z", reason: "Remarcada no Pipedrive", origin: "PIPEDRIVE_WEBHOOK" })))
      .toMatchObject({ title: "Remarcada: 20/11 às 15:00 → 27/11 às 10:00", note: "Remarcada no Pipedrive · pelo Pipedrive", tone: "warn" });
    expect(eventRow(ev({ type: "PIPEDRIVE_STAGE", pipedriveStageId: 31, stageName: "AT Diag. Realizada", origin: "PIPEDRIVE_SYNC" })).title).toBe("Etapa no Pipedrive: AT Diag. Realizada");
    expect(eventRow(ev({ type: "REOPENED", reason: "Card voltou para AT Diag. Agendada no Pipedrive" })).title).toBe("Agendada de novo");
    for (const type of ["DONE", "NO_SHOW", "CANCELED"] as const) expect(eventRow(ev({ type })).title).toBeTruthy();
  });
});
