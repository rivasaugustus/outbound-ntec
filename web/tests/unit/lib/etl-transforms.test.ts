import { describe, it, expect } from "vitest";
import {
  cycleEnds, cycleKindOf, mergeWeekPeriods, cycleStatusOf, displayNameOf, experimentStatusOf, genderOf, latestBy, localYmd, modeOf,
  parseRoleOverrides, pendingEmail, roleOfPapel, sizeCode,
} from "../../../scripts/etl-from-old/lib/transforms";

describe("ETL transforms (mapping.md)", () => {
  it("maps gender, kind, status and role", () => {
    expect(genderOf("Feminino")).toBe("FEMININO");
    expect(genderOf(null)).toBe("SEM_ARTIGO");
    expect(cycleKindOf("competicao")).toBe("HACKATHON");
    expect(cycleKindOf("ciclo")).toBe("CYCLE");
    expect(cycleKindOf("outro")).toBeNull();
    expect(cycleStatusOf("active")).toBe("ACTIVE");
    expect(cycleStatusOf("closed")).toBe("CLOSED");
    expect(cycleStatusOf("draft")).toBe("PLANNED");
    expect(roleOfPapel(" cn ")).toBe("CN");
    expect(roleOfPapel("estagiario")).toBeNull();
  });

  it("picks the display name from profile, then team, then e-mail", () => {
    expect(displayNameOf(" Ana ", "Ana Souza", "ana@x.com")).toBe("Ana");
    expect(displayNameOf("", "Ana Souza", "ana@x.com")).toBe("Ana Souza");
    expect(displayNameOf(null, null, "ana.s@x.com")).toBe("ana.s");
  });

  it("parses role overrides and rejects unknown roles", () => {
    const m = parseRoleOverrides(" A@X.com = lo+cn ; b@x.com=GC;");
    expect(m.get("a@x.com")).toEqual(["LO", "CN"]);
    expect(m.get("b@x.com")).toEqual(["GC"]);
    expect(parseRoleOverrides("").size).toBe(0);
    expect(() => parseRoleOverrides("a@x.com=BOSS")).toThrow(/BOSS/);
    expect(() => parseRoleOverrides("a@x.com")).toThrow();
  });

  it("takes the most common target, ties to the larger, and flags divergence", () => {
    expect(modeOf([])).toEqual({ value: null, divergent: false });
    expect(modeOf([5, 5, 5])).toEqual({ value: 5, divergent: false });
    expect(modeOf([5, 8, 8])).toEqual({ value: 8, divergent: true });
    expect(modeOf([5, 8])).toEqual({ value: 8, divergent: true });
  });

  it("converts timestamps to the local date", () => {
    expect(localYmd("2026-03-02T02:00:00Z")).toBe("2026-03-01");
    expect(localYmd("2026-03-02T12:00:00Z")).toBe("2026-03-02");
  });

  it("caps overlapping cycles to the day before the next start", () => {
    const { spans, capped } = cycleEnds([
      { id: "b", code: "26.2", startsOn: "2026-07-01", endsOn: null },
      { id: "a", code: "26.1", startsOn: "2026-02-01", endsOn: "2026-07-10" },
      { id: "h", code: "Hacka", startsOn: "2026-01-10", endsOn: null },
    ]);
    expect(spans.map((s) => [s.code, s.endsOn])).toEqual([["Hacka", "2026-01-31"], ["26.1", "2026-06-30"], ["26.2", null]]);
    expect(capped).toEqual([
      { code: "Hacka", from: "(sem fim)", to: "2026-01-31" },
      { code: "26.1", from: "2026-07-10", to: "2026-06-30" },
    ]);
  });

  it("never ends a cycle before it starts", () => {
    const { spans } = cycleEnds([{ id: "a", code: "x", startsOn: "2026-02-10", endsOn: "2026-02-01" }]);
    expect(spans[0].endsOn).toBe("2026-02-10");
  });

  it("keeps the latest row per key", () => {
    const rows = [
      { k: "s1|u1", at: "2026-01-01", v: 1 }, { k: "s1|u1", at: "2026-01-05", v: 2 },
      { k: "s1|u2", at: "2026-01-03", v: 3 }, { k: "s1|u1", at: "2026-01-02", v: 4 },
    ];
    const { kept, dropped } = latestBy(rows, (r) => r.k, (r) => r.at);
    expect(kept.map((r) => r.v).sort()).toEqual([2, 3]);
    expect(dropped.map((r) => r.v).sort()).toEqual([1, 4]);
  });

  it("maps experiment status, size codes and pending e-mails", () => {
    expect(experimentStatusOf("Rodando")).toBe("RUNNING");
    expect(experimentStatusOf("encerrado")).toBe("FINISHED");
    expect(experimentStatusOf("rascunho")).toBe("PLANNED");
    expect(experimentStatusOf("??")).toBeNull();
    expect(sizeCode("Médio Porte")).toBe("medio_porte");
    expect(sizeCode("51-200 funcionários")).toBe("51_200_funcionarios");
    expect(sizeCode("  ")).toBe("sem_porte");
    expect(pendingEmail("João.S")).toBe("joao.s@pendente.invalid");
  });

  it("merges week-only periods into the cycle with weeks that contains them", () => {
    const span = (id: string, startsOn: string, endsOn: string | null, hasWeeks = false, kind = "CYCLE") =>
      ({ id, code: id, startsOn, endsOn, hasWeeks, kind });
    const alias = mergeWeekPeriods([
      span("oficial", "2026-11-09", "2026-11-27", true),
      span("s1", "2026-11-09", "2026-11-13"),
      span("s3", "2026-11-23", "2026-11-26"),
      span("after", "2026-11-25", "2026-12-02"), // runs past the host: stays a cycle
      span("hacka", "2026-11-10", "2026-11-12", false, "HACKATHON"), // other kind
      span("open", "2026-11-10", null), // no end: not a week
    ]);
    expect([...alias]).toEqual([["s1", "oficial"], ["s3", "oficial"]]);
  });
});
