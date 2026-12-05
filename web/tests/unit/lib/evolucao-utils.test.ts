import { describe, it, expect } from "vitest";
import { delta, hunterRows, pct, series, tableRows, targetLine, wk } from "@/frontend/(user-protected)/evolucao/_utils/evolucao";
import { SAMPLE_EVOLUTION as E } from "@/frontend/componentes/_components/GalleryEvolucao";

describe("evolucao utils", () => {
  it("labels and percentages", () => {
    expect([wk(3), wk(12)]).toEqual(["S03", "S12"]);
    expect([pct({ n: 1, d: 8, pct: 12.5 }), pct({ n: 1, d: 8, pct: 12.5 }, 0), pct({ n: 0, d: 0, pct: null })]).toEqual(["12,5%", "13%", "—"]);
  });
  it("delta vs the week before, good or bad by direction", () => {
    const s = series(E.weeks);
    expect(delta(s.ats, E.weeks)).toEqual({ text: "−4 vs. S04", good: false });
    expect(delta(s.late, E.weeks, { upGood: false })).toEqual({ text: "igual a S04", good: null });
    expect(delta(s.companies, E.weeks, { digits: 1 })).toEqual({ text: "+0,5 vs. S04", good: true });
    expect(delta([3], E.weeks.slice(0, 1))).toBeNull();
    expect(delta([3, null], E.weeks)).toBeNull();
  });
  it("target line", () => {
    expect(targetLine(E.summary)).toBe("meta batida em 2 de 4 semanas fechadas");
    expect(targetLine({ targetMet: 0, closedWithTarget: 0 })).toBe("nenhuma semana fechada com meta ainda");
    expect(targetLine({ targetMet: 1, closedWithTarget: 1 })).toBe("meta batida em 1 de 1 semana fechada");
  });
  it("table rows with counts", () => {
    const rows = tableRows(E.weeks);
    expect(rows.map((r) => r.label)).toContain("Positiva → AT");
    expect(rows.find((r) => r.label === "Taxa de resposta")!.cells[0]).toBe("10,0% (30/300)");
    expect(rows.find((r) => r.label === "Empresas por hunter")!.cells[3]).toBe("8,5");
  });
  it("small multiples share one scale; companies only for who has the target", () => {
    expect(hunterRows(E.hunters, "onTime").yMax).toBe(100);
    const c = hunterRows(E.hunters, "companies");
    expect(c.rows.map((r) => r.name)).toEqual(["Ana Ribeiro", "Bruno Lima"]);
    expect(c.yMax).toBe(13); // ceil(11 × 1.15)
    expect(hunterRows(E.hunters, "ats").rows).toHaveLength(3);
  });
});
