import { describe, it, expect } from "vitest";
import { periodLabel, weekCode } from "@/lib/period-label";

const cycle = { code: "26.2", kind: "CYCLE", status: "ACTIVE" };
const week = { number: 8, startsOn: "2026-11-24T00:00:00.000Z", endsOn: "2026-11-28T00:00:00.000Z" };

describe("periodLabel", () => {
  it("formats cycle, week code and dd/mm range", () => {
    expect(periodLabel({ cycle, week })).toBe("Ciclo 26.2 · S08 · 24/11 a 28/11");
  });
  it("hackathon, closed/planned and missing parts", () => {
    expect(periodLabel({ cycle: { ...cycle, kind: "HACKATHON" }, week })).toBe("Hackathon 26.2 · S08 · 24/11 a 28/11");
    expect(periodLabel({ cycle: { ...cycle, status: "CLOSED" }, week: null })).toBe("Ciclo 26.2 (encerrado) · sem semanas");
    expect(periodLabel({ cycle: null, week: null })).toBe("Sem ciclo ativo");
  });
  it("weekCode pads", () => {
    expect(weekCode(3)).toBe("S03");
    expect(weekCode(12)).toBe("S12");
  });
});
