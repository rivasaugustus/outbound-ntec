import { describe, it, expect } from "vitest";
import { groupByWeek, previewCounts, registerable, registeredMessage } from "@/frontend/(user-protected)/empresas/_utils/companies";

const r = (name: string, status: "new" | "similar" | "free" | "mine" | "blocked") => ({ name, nameKey: name, status, note: "" });
const p = (name: string, week: number | null) => ({ id: name, weekId: null, prospectedOn: "", lastActivityAt: "", contacts: 0, week: week ? { number: week } : null, company: { name } } as never);

describe("empresas utils", () => {
  it("registers new, similar and free; counts the rest", () => {
    const rows = [r("A", "new"), r("B", "similar"), r("C", "free"), r("D", "mine"), r("E", "blocked")];
    expect(registerable(rows).map((x) => x.name)).toEqual(["A", "B", "C"]);
    expect(previewCounts(rows)).toEqual({ toRegister: 3, mine: 1, blocked: 1 });
  });

  it("groups by week, newest first, names sorted", () => {
    const g = groupByWeek([p("Zeta", 7), p("Beta", 8), p("Alfa", 8)]);
    expect(g.map((x) => [x.week, x.items.map((i: { company: { name: string } }) => i.company.name)])).toEqual([[8, ["Alfa", "Beta"]], [7, ["Zeta"]]]);
  });

  it("message with and without a target", () => {
    expect(registeredMessage(3, "S08", 11, 10)).toBe("3 empresas cadastradas em S08. Agora são 11 de 10.");
    expect(registeredMessage(1, "S08", 1, null)).toBe("1 empresa cadastrada em S08.");
  });
});
