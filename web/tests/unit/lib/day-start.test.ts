import { describe, expect, it } from "vitest";
import { dayStartUtc } from "@/lib/date-only";

describe("dayStartUtc", () => {
  it("00:00 in São Paulo is 03:00 UTC", () => {
    expect(dayStartUtc("2026-11-22")).toEqual(new Date("2026-11-22T03:00:00Z"));
  });
  it("23:30 on the last day counts in the week; 00:30 the next day doesn't", () => {
    const end = dayStartUtc("2026-11-23"); // exclusive bound after endsOn 22/11
    expect(new Date("2026-11-23T02:30:00Z") < end).toBe(true); // 22/11 23:30 BRT
    expect(new Date("2026-11-23T03:30:00Z") < end).toBe(false); // 23/11 00:30 BRT
  });
  it("other timezones and a DST zone", () => {
    expect(dayStartUtc("2026-07-01", "UTC")).toEqual(new Date("2026-07-01T00:00:00Z"));
    expect(dayStartUtc("2026-07-01", "America/New_York")).toEqual(new Date("2026-07-01T04:00:00Z"));
    expect(dayStartUtc("2026-01-15", "America/New_York")).toEqual(new Date("2026-01-15T05:00:00Z"));
  });
});
