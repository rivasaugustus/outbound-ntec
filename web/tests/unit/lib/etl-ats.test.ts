import { describe, it, expect } from "vitest";
import { activitiesOf, AT_STATUS, cardFor, cardTitleParts, existingAtFor, EVENT_ORIGIN, importedAtFromCard, mapped } from "../../../scripts/etl-from-old/lib/ats";
import type { PdActivity, PdDeal, PipedriveConfig } from "../../../src/lib/outbound/pipedrive";

const cfg: PipedriveConfig = {
  atStageId: 108, afterAtStages: new Set([31, 33]), stageNames: new Map([[108, "AT Diag. Agendada"], [31, "AT Diag. Realizada"]]),
  outcomes: { done: 663, rescheduled: 664, noShow: 665, canceled: 666 },
};
const noon = new Date("2026-11-18T12:00:00-03:00");
const deal = (o: Partial<PdDeal>): PdDeal => ({ id: 9, stage_id: 108, status: "open", update_time: "2026-11-18T20:00:00.000Z", stage_change_time: "2026-11-18T20:00:00.000Z", ...o });
const task = (o: Partial<PdActivity>): PdActivity => ({ id: 77, subject: "AT - 16h30 @ana", due_date: "2026-11-18", done: false, add_time: "2026-11-10T10:00:00.000Z", ...o });

describe("ETL ATs: enums", () => {
  it("maps known values and returns null for unknown ones", () => {
    expect(mapped(AT_STATUS, "no_show")).toBe("NO_SHOW");
    expect(mapped(EVENT_ORIGIN, "pipedrive_reconciliacao")).toBe("PIPEDRIVE_SYNC");
    expect(mapped(AT_STATUS, "toString")).toBeNull();
    expect(mapped(AT_STATUS, null)).toBeNull();
  });

  it("turns the activity columns into rows", () => {
    expect(activitiesOf({ at: 1, tp1: null, tp3: 3, tp4: null })).toEqual([{ kind: "at", activityId: 1 }, { kind: "tp3", activityId: 3 }]);
  });
});

describe("ETL ATs: card of a card-less AT", () => {
  it("reads the title as [tag] Company - Prospect", () => {
    expect(cardTitleParts("[Hacka 26.2 - Ana] Acme - Foo Ltda - João Silva")).toEqual({ company: "Acme - Foo Ltda", prospect: "João Silva" });
    expect(cardTitleParts("🟡Acme - Maria")).toEqual({ company: "Acme", prospect: "Maria" });
    expect(cardTitleParts("Acme")).toBeNull();
  });

  it("links only a single exact match not taken by another AT", () => {
    const cards = [{ dealId: 1, title: "[x] ACME S.A. - João Silva" }, { dealId: 2, title: "Beta - Maria Souza" }, { dealId: 3, title: "Beta - Maria Souza" }, { dealId: 4, title: "Gama - Rui" }];
    expect(cardFor({ prospect: "joão silva", company: "Acme" }, cards, new Set())).toBe(1);
    expect(cardFor({ prospect: "Maria Souza", company: "Beta" }, cards, new Set())).toBeNull(); // two cards
    expect(cardFor({ prospect: "Rui", company: "Gama" }, cards, new Set([4]))).toBeNull(); // taken
    expect(cardFor({ prospect: "João", company: "Acme" }, cards, new Set())).toBeNull(); // not the same name
  });
});

describe("ETL ATs: imported AT from its card", () => {
  it("takes the time from the AT task and stays scheduled at the AT stage", () => {
    const r = importedAtFromCard(noon, deal({}), [task({})], cfg);
    expect(r.scheduled.toISOString()).toBe("2026-11-18T19:30:00.000Z");
    expect(r.events.map((e) => e.type)).toEqual(["PIPEDRIVE_STAGE"]);
  });

  it("is done when the card moved past the AT; lost at the AT stage: done (didn't advance) after the meeting, canceled before it", () => {
    expect(importedAtFromCard(noon, deal({ stage_id: 31 }), [task({ done: true })], cfg).events.map((e) => e.type)).toEqual(["PIPEDRIVE_STAGE", "DONE"]);
    const lostOn = (t: string) => importedAtFromCard(noon, deal({ status: "lost", lost_time: t }), [], cfg).events.map((e) => e.type);
    expect(lostOn(new Date(noon.getTime() + 86_400_000).toISOString())).toEqual(["PIPEDRIVE_STAGE", "DONE"]);
    expect(lostOn(new Date(noon.getTime() - 86_400_000).toISOString())).toEqual(["PIPEDRIVE_STAGE", "CANCELED"]);
  });

  it("keeps the old date at midday without an AT task", () => {
    expect(importedAtFromCard(noon, deal({}), [task({ subject: "TP1 - mensagem" })], cfg).scheduled).toEqual(noon);
  });
});

describe("ETL ATs: card-less AT already registered", () => {
  const rows = [
    { id: "icl", prospect: "Júlio Miyamoto", company: "ICL América do Sul" },
    { id: "altus", prospect: "Leonardo Santos", company: "Altus Sistemas de Automação" },
    { id: "r1", prospect: "Ana Lima", company: "Roche" },
    { id: "r2", prospect: "Ana Souza", company: "Roche" },
  ];
  it("matches by company and first name, accents and extra names aside", () => {
    expect(existingAtFor({ prospect: "Julio Miyamoto", company: "ICL América do Sul" }, rows)).toBe("icl");
    expect(existingAtFor({ prospect: "Leonardo Carvalho Santos", company: "Altus Sistemas de Automação" }, rows)).toBe("altus");
  });
  it("is null when the company or the first name differs, or two rows match", () => {
    expect(existingAtFor({ prospect: "Pedro Miyamoto", company: "ICL América do Sul" }, rows)).toBeNull();
    expect(existingAtFor({ prospect: "Júlio Miyamoto", company: "Outra" }, rows)).toBeNull();
    expect(existingAtFor({ prospect: "Ana", company: "Roche" }, rows)).toBeNull();
  });
});
