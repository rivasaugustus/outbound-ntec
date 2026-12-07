import { describe, it, expect } from "vitest";
import { closedWeightsText, defaultWeek, weekTag, closeConfirmText, countsLine, csvLinks, fromForm, heroWeek, pendingText, rankingBars, toForm, weekName, weekStatus, weeksLine, weightItems } from "@/frontend/(user-protected)/competicao/_utils/competicao";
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

describe("week close (A5e)", () => {
  const [s1, s2] = SAMPLE_COMPETITION.weeks;
  it("status: closed (who, when), past and open, running", () => {
    expect(weekStatus(s1)).toEqual({ tone: "ok", text: "Fechada por Lia Moura em 15/12: resultado oficial, não muda mais." });
    expect(weekStatus(s2).tone).toBe("warn");
    expect(weekStatus({ closed: null, closable: false, partial: true }).text).toBe("Semana em andamento: a nota ainda muda.");
  });
  it("opens on the week waiting for the LO (on Monday the latest week just started); picker tags", () => {
    expect(defaultWeek(SAMPLE_COMPETITION.weeks)).toBe("w2");
    expect(defaultWeek([s1, { ...s2, closable: false }])).toBe("w2"); // none to close: the latest
    expect(defaultWeek([])).toBe("");
    expect(SAMPLE_COMPETITION.weeks.map(weekTag)).toEqual([" · fechada", " · aberta", ""]);
  });
  it("a closed week with other weights says which", () => {
    expect(closedWeightsText(s1.closed, DEFAULT_HUNTER_SCORE)).toBe("Pesos do fechamento: M 1,0 · R 1,2 · A 2,5 · P 7,3 · esperado 82,0%.");
    expect(closedWeightsText({ config: DEFAULT_HUNTER_SCORE }, DEFAULT_HUNTER_SCORE)).toBeNull();
    expect(closedWeightsText(null, DEFAULT_HUNTER_SCORE)).toBeNull();
  });
  it("pending in the week's tense; the confirmation says what stays out", () => {
    expect(pendingText(s2)).toBe("1 AT passada sem resultado fica fora de agendadas e realizadas até o resultado chegar.");
    expect(pendingText({ ...s1, pending: 2 })).toBe("2 ATs estavam sem resultado no fechamento e ficaram fora de agendadas e realizadas.");
    expect(pendingText(s1)).toBeNull();
    expect(closeConfirmText(s2)).toContain("1 AT ainda está sem resultado e fica fora de agendadas e realizadas para sempre");
    expect(closeConfirmText({ number: 1, pending: 0 })).toBe("O ranking de S01 fica congelado com os pesos atuais. Dá para reabrir enquanto o ciclo estiver aberto.");
  });
});
