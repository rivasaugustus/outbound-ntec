import { describe, it, expect } from "vitest";
import { formatPct, goalSignal } from "@/lib/goal-signal";

describe("goalSignal", () => {
  it("ok at or above the goal, near from 70%, low below", () => {
    expect(goalSignal(10, 10)).toBe("ok");
    expect(goalSignal(12, 10)).toBe("ok");
    expect(goalSignal(7, 10)).toBe("near");
    expect(goalSignal(6.9, 10)).toBe("low");
    expect(goalSignal(0, 10)).toBe("low");
  });
  it("no goal counts as met", () => {
    expect(goalSignal(0, 0)).toBe("ok");
  });
});

describe("formatPct", () => {
  it("pt-BR with one decimal; zero total is 0", () => {
    expect(formatPct(54, 457)).toBe("11,8%");
    expect(formatPct(1, 0)).toBe("0,0%");
  });
});
