import { describe, it, expect } from "vitest";
import { assignSuggestions, suggestionPairs, suggestionPool, suggestionText } from "@/lib/outbound/suggested-day";

const day = (ymd: string, hours: number[]) => ({ ymd, slots: hours.map((hour) => ({ start: "", hour, cns: ["cn"] })) });
// 2026-12-14 is a Monday
const days = [day("2026-12-14", [9, 14, 16]), day("2026-12-15", [10, 13, 15]), day("2026-12-16", [8, 17])];

describe("suggestionPool", () => {
  const k = (p: { ymd: string; hour: number }[]) => p.map((s) => `${s.ymd.slice(8)}@${s.hour}`);
  it("leaves today out; only the afternoons, interleaved by day (no morning while an afternoon is free)", () => {
    expect(k(suggestionPool(days, "2026-12-14"))).toEqual(["15@13", "16@17", "15@15"]);
    expect(k(suggestionPool(days, "2026-12-11"))).toEqual(["14@14", "15@13", "16@17", "14@16", "15@15"]);
  });
  it("mornings only when no afternoon is free", () => {
    expect(k(suggestionPool([day("2026-12-15", [9, 10]), day("2026-12-16", [8])], "2026-12-14"))).toEqual(["15@9", "16@8", "15@10"]);
  });
});

describe("suggestionText", () => {
  it("in time order, joined by 'ou'; one slot → one option", () => {
    expect(suggestionText([{ ymd: "2026-12-16", hour: 17 }, { ymd: "2026-12-15", hour: 13 }])).toBe("terça (15/12) às 13h ou quarta (16/12) às 17h");
    expect(suggestionText([{ ymd: "2026-12-15", hour: 13 }])).toBe("terça (15/12) às 13h");
  });
});

describe("assignSuggestions", () => {
  const pool = suggestionPool(days, "2026-12-11"); // 14@14 15@13 16@17 14@16 15@15
  it("2 afternoon options on different days per contact; afternoons repeat once all were handed out, never a morning", () => {
    const { byKey, next } = assignSuggestions(["a", "b", "c", "d"], pool);
    expect(byKey).toEqual({
      a: "segunda (14/12) às 14h ou terça (15/12) às 13h",
      b: "segunda (14/12) às 16h ou quarta (16/12) às 17h",
      c: "segunda (14/12) às 14h ou terça (15/12) às 15h",
      d: "segunda (14/12) às 14h ou terça (15/12) às 13h",
    });
    expect(next).toBe(4);
  });
  it("the same contact twice (WhatsApp + LinkedIn) gets one suggestion", () => {
    const r = assignSuggestions(["a", "a", "b"], pool);
    expect(Object.keys(r.byKey)).toEqual(["a", "b"]);
    expect(r.next).toBe(2);
  });
  it("starting offset; wraps only when slots run out; 0 or 1 slot", () => {
    expect(assignSuggestions(["x"], pool, 1).byKey.x).toBe("segunda (14/12) às 16h ou quarta (16/12) às 17h");
    expect(assignSuggestions(["x"], pool, 4).byKey.x).toBe("segunda (14/12) às 16h ou quarta (16/12) às 17h");
    expect(assignSuggestions(["x"], [], 0)).toEqual({ byKey: {}, next: 0 });
    expect(assignSuggestions(["x", "y"], [{ ymd: "2026-12-15", hour: 14 }]).byKey).toEqual({ x: "terça (15/12) às 14h", y: "terça (15/12) às 14h" });
  });
});

describe("suggestionPairs", () => {
  const key = (p: { ymd: string; hour: number }[]) => p.map((s) => `${s.ymd.slice(8)}@${s.hour}`).join("+");
  it("uneven days: another day's slot before the same day; same day only when nothing else is left; the leftover repeats another day's", () => {
    const uneven = [day("2026-12-14", [9, 13, 14, 15, 16, 17]), day("2026-12-15", [9, 13])];
    expect(suggestionPairs(suggestionPool(uneven, "2026-12-11")).map(key)).toEqual(["14@13+15@13", "14@14+14@15", "14@16+14@17"]);
    expect(suggestionPairs(suggestionPool([day("2026-12-14", [13, 14, 15]), day("2026-12-15", [13])], "2026-12-11")).map(key)).toEqual(["14@13+15@13", "14@14+14@15"]);
    expect(suggestionPairs(suggestionPool([day("2026-12-14", [13]), day("2026-12-15", [13]), day("2026-12-16", [14])], "2026-12-11")).map(key)).toEqual(["14@13+15@13", "16@14+14@13"]);
  });
});
