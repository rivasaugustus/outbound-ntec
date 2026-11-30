import { describe, it, expect } from "vitest";
import { cellLabel, indexAllocations, isProspector, visibleWeeks } from "@/frontend/(user-protected)/alocacoes/_utils/grid";

const weeks = Array.from({ length: 11 }, (_, i) => ({ id: `w${i + 1}` }));
const ids = (ws: { id: string }[]) => ws.map((w) => w.id);

describe("allocation grid", () => {
  it("shows two weeks before the current and one after, clamped to the edges", () => {
    expect(ids(visibleWeeks(weeks, "w8"))).toEqual(["w6", "w7", "w8", "w9"]);
    expect(ids(visibleWeeks(weeks, "w1"))).toEqual(["w1", "w2", "w3", "w4"]);
    expect(ids(visibleWeeks(weeks, "w11"))).toEqual(["w8", "w9", "w10", "w11"]);
    expect(ids(visibleWeeks(weeks.slice(0, 2), "w2"))).toEqual(["w1", "w2"]);
    expect(visibleWeeks([], null)).toEqual([]);
  });

  it("only hunters and ingressantes are allocated", () => {
    expect(isProspector(["HUNTER", "CN"])).toBe(true);
    expect(isProspector(["INGRESSANTE"])).toBe(true);
    expect(isProspector(["LO", "CN"])).toBe(false);
  });

  it("indexes allocations by week+member and labels them", () => {
    const a = { weekId: "w8", memberId: "ana", sector: { name: "Saúde" }, subsector: { name: "Hospitais" } };
    const map = indexAllocations({ w8: [a] });
    expect(cellLabel(map.get("w8|ana"))).toBe("Saúde › Hospitais");
    expect(cellLabel({ ...a, subsector: null })).toBe("Saúde");
    expect(cellLabel(map.get("w9|ana"))).toBeNull();
  });
});
