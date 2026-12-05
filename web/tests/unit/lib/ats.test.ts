import { describe, expect, it } from "vitest";
import { approachForAt, sameCompany, suggestionsFor, summaryOf, type AtLogEvent } from "@/lib/outbound/ats";

const T = (iso: string) => new Date(iso);
const ev = (type: AtLogEvent["type"], at: string, o: Partial<AtLogEvent> = {}): AtLogEvent => ({ type, occurredAt: T(at), createdAt: T(at), newScheduledFor: null, pipedriveStageId: null, ...o });

describe("AT summary from the log (DM-05)", () => {
  it("booked → scheduled at the booked time; rescheduled moves it and counts", () => {
    const log = [ev("BOOKED", "2026-11-18T12:00:00Z", { newScheduledFor: T("2026-11-20T18:00:00Z") }), ev("RESCHEDULED", "2026-11-19T12:00:00Z", { newScheduledFor: T("2026-11-27T13:00:00Z") })];
    expect(summaryOf(log)).toEqual({ status: "SCHEDULED", scheduledCurrent: T("2026-11-27T13:00:00Z"), pipedriveStageId: null, reschedules: 1 });
  });
  it("status from the latest non-stage event, even when it arrives out of order; reopen goes back", () => {
    const booked = ev("BOOKED", "2026-11-18T12:00:00Z", { newScheduledFor: T("2026-11-20T18:00:00Z") });
    const noShow = ev("NO_SHOW", "2026-11-20T19:00:00Z");
    const stage = ev("PIPEDRIVE_STAGE", "2026-11-21T10:00:00Z", { pipedriveStageId: 31 });
    expect(summaryOf([noShow, stage, booked])).toMatchObject({ status: "NO_SHOW", pipedriveStageId: 31, scheduledCurrent: T("2026-11-20T18:00:00Z") });
    expect(summaryOf([booked, noShow, ev("REOPENED", "2026-11-20T20:00:00Z")]).status).toBe("SCHEDULED");
    expect(summaryOf([booked, ev("DONE", "2026-11-20T19:00:00Z")]).status).toBe("DONE");
  });
});

describe("matching an AT to an approach (B16)", () => {
  const c = (approachId: string, contactName: string, companyName: string | null) => ({ approachId, memberId: "ana", contactName, companyName });
  it("company: equal key, or one contains the other", () => {
    expect(sameCompany("Perplan Incorporações Ltda", "perplan incorporacoes")).toBe(true);
    expect(sameCompany("Perplan", "Perplan Incorporações")).toBe(true);
    expect(sameCompany("Acme", "Outra")).toBe(false);
  });
  it("same name + compatible company (or none on the contact), exactly one; else null", () => {
    expect(approachForAt({ prospect: "Lucas Verdolini", company: "Perplan" }, [c("a1", "lucas verdolini", "Perplan Incorporações"), c("a2", "Lucas Verdolini", "Outra")])).toBe("a1");
    expect(approachForAt({ prospect: "Lucas Verdolini", company: "Perplan" }, [c("a1", "Lucas Verdolini", null)])).toBe("a1");
    expect(approachForAt({ prospect: "Lucas Verdolini", company: "Perplan" }, [c("a1", "Lucas Verdolini", null), c("a2", "Lucas Verdolini", "Perplan")])).toBeNull();
    expect(approachForAt({ prospect: "Lucas", company: "Perplan" }, [c("a1", "Lucas Verdolini", "Perplan")])).toBeNull();
  });
  it("the same contact in several cycles: the open approach, else the most recent; two open → null", () => {
    const m = (id: string, open: boolean, imported: string, contactId = "c1") => ({ ...c(id, "Lucas Verdolini", "Perplan"), contactId, open, importedAt: new Date(imported) });
    const at = { prospect: "Lucas Verdolini", company: "Perplan" };
    expect(approachForAt(at, [m("old", false, "2026-03-01"), m("new", true, "2026-09-01")])).toBe("new");
    expect(approachForAt(at, [m("old", false, "2026-03-01"), m("new", false, "2026-09-01")])).toBe("new");
    expect(approachForAt(at, [m("a", true, "2026-03-01"), m("b", true, "2026-09-01")])).toBeNull();
    expect(approachForAt(at, [m("a", true, "2026-03-01"), m("b", false, "2026-09-01", "c2")])).toBeNull();
  });
  it("suggestions: best first with a level; unrelated names left out", () => {
    const s = suggestionsFor({ prospect: "Pedro Henrique Lima", company: "Grupo Ferraz" }, [
      c("a1", "Pedro Henrique Lima", "Grupo Ferraz Alimentos"), c("a2", "Pedro Lima", null), c("a3", "Pedro Antunes", "Mercadão"), c("a4", "Joana Dias", "Grupo Ferraz"),
    ]);
    expect(s.map((x) => [x.approachId, x.level])).toEqual([["a1", "alta"], ["a2", "baixa"]]);
  });
});
