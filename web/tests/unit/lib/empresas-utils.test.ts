import { describe, it, expect } from "vitest";
import { groupByWeek, movedMessage, previewCounts, registerable, registeredMessage, startedWeeks } from "@/frontend/(user-protected)/empresas/_utils/companies";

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

  it("weeks to choose: already started (today's included), newest first", () => {
    const w = (number: number, startsOn: string) => ({ id: `w${number}`, number, startsOn: `${startsOn}T00:00:00.000Z`, endsOn: "" });
    expect(startedWeeks([w(4, "2026-11-30"), w(5, "2026-12-07"), w(6, "2026-12-14")], "2026-12-08").map((x) => x.number)).toEqual([5, 4]);
    expect(movedMessage(1, "S04")).toBe("1 empresa movida para S04.");
    expect(movedMessage(22, "S04")).toBe("22 empresas movidas para S04.");
  });
});
