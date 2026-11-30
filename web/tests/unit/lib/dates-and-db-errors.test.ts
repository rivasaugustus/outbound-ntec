import { describe, it, expect } from "vitest";
import { isWithin, todayInTimezone } from "@/lib/outbound/dates";
import { dbErrorResponse } from "@/utils/api/server/apiError";

const d = (s: string) => new Date(`${s}T00:00:00.000Z`);

describe("todayInTimezone", () => {
  it("uses the São Paulo calendar date, not UTC", () => {
    // 02:00 UTC on Dec 1 is still Nov 30 in São Paulo (UTC-3)
    expect(todayInTimezone("America/Sao_Paulo", new Date("2026-12-01T02:00:00Z"))).toEqual(d("2026-11-30"));
    expect(todayInTimezone("America/Sao_Paulo", new Date("2026-12-01T04:00:00Z"))).toEqual(d("2026-12-01"));
  });
});

describe("isWithin", () => {
  it("is inclusive and open-ended when the end is null", () => {
    expect(isWithin(d("2026-10-06"), d("2026-10-06"), d("2026-12-19"))).toBe(true);
    expect(isWithin(d("2026-12-20"), d("2026-10-06"), d("2026-12-19"))).toBe(false);
    expect(isWithin(d("2030-01-01"), d("2026-10-06"), null)).toBe(true);
  });
});

describe("dbErrorResponse", () => {
  const pg = (code: string, prismaCode = "P2039") => ({ code: prismaCode, meta: { driverAdapterError: { cause: { originalCode: code } } } });

  it.each([
    [{ code: "P2002" }, 409],
    [{ code: "P2003" }, 409],
    [{ code: "P2025" }, 404],
    [pg("23P01"), 409],
    [pg("23514"), 409],
    [pg("23505", "P2010"), 409],
  ])("%j → %i", (err, status) => {
    expect(dbErrorResponse(err)?.status).toBe(status);
  });

  it("reads the code from cause.code too", () => {
    expect(dbErrorResponse({ code: "P2039", meta: { driverAdapterError: { cause: { code: "23P01" } } } })?.status).toBe(409);
  });

  it("ignores unknown errors", () => {
    expect(dbErrorResponse(pg("42P01"))).toBeNull();
    expect(dbErrorResponse(new Error("boom"))).toBeNull();
    expect(dbErrorResponse(null)).toBeNull();
  });
});
