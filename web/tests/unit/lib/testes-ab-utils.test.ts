import { describe, it, expect } from "vitest";
import { blankForm, bodyOf, formOf, leaderOf, messagesText, missingText, pctText, prospectors, smallSampleText, toggle, weeksLabel } from "@/frontend/(user-protected)/testes-ab/_utils/testes-ab";
import { SAMPLE_EXPERIMENT as E } from "@/frontend/componentes/_components/GalleryTestesAb";

const W = [{ id: "w9", number: 9 }, { id: "w10", number: 10 }];

describe("Testes A/B text", () => {
  it("weeks, rates and messages", () => {
    expect(weeksLabel(E)).toBe("S09 a S10 · 07/12 a 18/12");
    expect(weeksLabel({ ...E, endWeek: { id: "w9", number: 9, endsOn: "2026-12-11" } })).toBe("S09 · 07/12 a 11/12");
    expect([pctText(E.variants[1].replyRate), pctText({ n: 0, d: 0, pct: null })]).toEqual(["17,3%", "—"]);
    expect([messagesText(E.variants[0]), messagesText(E.variants[1])]).toEqual(["Mensagens atuais (padrão)", "2 mensagens próprias (Cadência e mensagens)"]);
    expect(smallSampleText(E)).toMatch(/^Amostra pequena: 7 ATs no total\./);
  });
  it("leader = higher reply rate; none on a tie or without touches", () => {
    expect(leaderOf(E.variants)).toBe("vB");
    const [a, b] = E.variants;
    expect(leaderOf([a, { ...b, replyRate: a.replyRate }])).toBeNull();
    expect(leaderOf([a, { ...b, replyRate: { n: 0, d: 0, pct: null } }])).toBeNull();
  });
  it("who still lacks an allocation, grouped by hunter", () => {
    const name = (id: string) => ({ ana: "Ana", bia: "Bia" } as Record<string, string>)[id];
    expect(missingText([{ weekNumber: 11, memberId: "ana" }, { weekNumber: 10, memberId: "ana" }, { weekNumber: 10, memberId: "bia" }], name))
      .toBe("Ainda sem alocação: Ana (S10, S11); Bia (S10). Recebem a variante quando forem alocados.");
    expect(missingText([], name)).toBeNull();
  });
});

describe("Testes A/B form", () => {
  it("one variant per hunter; edit form from the test", () => {
    let f = blankForm(W);
    f = toggle(f, "A", "ana");
    f = toggle(f, "B", "ana"); // moves to B
    expect([f.A, f.B]).toEqual([[], ["ana"]]);
    expect(toggle(f, "B", "ana").B).toEqual([]);
    expect(formOf(E)).toMatchObject({ name: "Abertura com pergunta", startWeekId: "w9", endWeekId: "w10", A: ["ana"], B: ["bruno", "julia"] });
  });
  it("body or the first problem", () => {
    const ok = { ...formOf(E), description: "  " };
    expect(bodyOf(ok, W)).toEqual({ body: { name: "Abertura com pergunta", description: null, startWeekId: "w9", endWeekId: "w10", variants: { A: ["ana"], B: ["bruno", "julia"] } } });
    expect(bodyOf({ ...ok, name: " " }, W)).toEqual({ error: "Dê um nome ao teste." });
    expect(bodyOf({ ...ok, startWeekId: "w10", endWeekId: "w9" }, W)).toHaveProperty("error", "A semana final deve ser igual ou posterior à inicial.");
    expect(bodyOf({ ...ok, B: [] }, W)).toHaveProperty("error", "Coloque ao menos um hunter em cada variante.");
  });
  it("only hunters and ingressantes, by name", () => {
    const people = [{ id: "z", displayName: "Zé", roles: ["HUNTER"] }, { id: "c", displayName: "Caio", roles: ["CN"] }, { id: "a", displayName: "Alice", roles: ["INGRESSANTE", "CN"] }];
    expect(prospectors(people).map((p) => p.id)).toEqual(["a", "z"]);
  });
});
