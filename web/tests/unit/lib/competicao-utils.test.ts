import { describe, it, expect } from "vitest";
import { countsLine, csvLinks, fromForm, heroWeek, rankingBars, toForm, weekName, weeksLine, weightItems } from "@/frontend/(user-protected)/competicao/_utils/competicao";
import { DEFAULT_HUNTER_SCORE } from "@/lib/outbound/hunter-score";
import { SAMPLE_COMPETITION } from "@/frontend/componentes/_components/GalleryCompeticao";

describe("Competição text", () => {
  it("hero = latest week with a winner; empty weeks are skipped", () => {
    expect(heroWeek(SAMPLE_COMPETITION.weeks)?.number).toBe(2);
    const empty = { ...SAMPLE_COMPETITION.weeks[1], winner: null, ranking: [] };
    expect(heroWeek([SAMPLE_COMPETITION.weeks[0], empty])?.number).toBe(1);
    expect(heroWeek([])).toBeNull();
  });
  it("week name Monday → Sunday; counts only list what happened", () => {
    expect(weekName(SAMPLE_COMPETITION.weeks[0])).toBe("S01 · 07/12 a 13/12");
    expect(countsLine({ M: 4, C: 5, R: 5, A: 2, P: 1 })).toBe("4 ATs marcadas, 5 de 5 realizadas, 2 aprofundamentos, 1 proposta");
    expect(countsLine({ M: 1, C: 0, R: 0, A: 0, P: 0 })).toBe("1 AT marcada");
  });
  it("bars relative to the leader; weeks won", () => {
    expect(rankingBars(SAMPLE_COMPETITION.ranking).map((r) => Math.round(r.pct))).toEqual([100, 84]);
    expect(rankingBars([])).toEqual([]);
    expect(weeksLine({ weeks: 3, weeksWon: 1 })).toBe("1 semana vencida · pontuou em 3");
  });
  it("weights shown as in the spec", () => {
    expect(weightItems(DEFAULT_HUNTER_SCORE).map((w) => w.value)).toEqual(["1,0", "1,2", "2,9", "7,3", "82,0%"]);
    expect(weightItems({ ...DEFAULT_HUNTER_SCORE, capP: 2 })[4].label).toContain("até 2 propostas por semana");
  });
  it("CSV links for the cycle", () => {
    expect(csvLinks("c1").map((l) => l.href)).toEqual(["/api/exports/ranking?view=ciclo&cycleId=c1", "/api/exports/ranking?view=semanas&cycleId=c1"]);
  });
});

describe("weights form", () => {
  it("round trip with decimal comma; empty cap = no cap", () => {
    const f = toForm(DEFAULT_HUNTER_SCORE);
    expect(f).toMatchObject({ wR: "1,2", tBar: "0,82", capP: "" });
    expect(fromForm(f)).toEqual({ config: DEFAULT_HUNTER_SCORE });
    expect(fromForm({ ...f, capP: "2" })).toEqual({ config: { ...DEFAULT_HUNTER_SCORE, capP: 2 } });
  });
  it("refuses empty, negative, T_BAR out of (0, 1] and a fractional cap", () => {
    const f = toForm(DEFAULT_HUNTER_SCORE);
    expect(fromForm({ ...f, wM: "" })).toHaveProperty("error");
    expect(fromForm({ ...f, wA: "-1" })).toHaveProperty("error");
    expect(fromForm({ ...f, tBar: "1,2" })).toHaveProperty("error");
    expect(fromForm({ ...f, tBar: "0" })).toHaveProperty("error");
    expect(fromForm({ ...f, capP: "1,5" })).toHaveProperty("error");
  });
});
