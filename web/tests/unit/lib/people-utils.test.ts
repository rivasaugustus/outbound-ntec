import { describe, it, expect } from "vitest";
import { emailInDomain, isWaiting, lastSeenLabel, toggleRole } from "@/frontend/(user-protected)/pessoas/_utils/people";

describe("people utils", () => {
  it("isWaiting: logged in, active, no role, not admin", () => {
    const p = { active: true, hasLoggedIn: true, roles: [], isAdmin: false };
    expect(isWaiting(p)).toBe(true);
    expect(isWaiting({ ...p, hasLoggedIn: false })).toBe(false);
    expect(isWaiting({ ...p, roles: ["HUNTER"] })).toBe(false);
    expect(isWaiting({ ...p, isAdmin: true })).toBe(false);
    expect(isWaiting({ ...p, active: false })).toBe(false);
  });

  it("toggleRole keeps canonical order", () => {
    expect(toggleRole(["GC"], "HUNTER")).toEqual(["HUNTER", "GC"]);
    expect(toggleRole(["HUNTER", "GC"], "HUNTER")).toEqual(["GC"]);
  });

  it("lastSeenLabel converts the timestamp to São Paulo", () => {
    expect(lastSeenLabel({ hasLoggedIn: false, lastSeenAt: null })).toBe("ainda não entrou");
    expect(lastSeenLabel({ hasLoggedIn: true, lastSeenAt: "2026-12-01T02:00:00.000Z" })).toBe("30/11");
  });

  it("emailInDomain", () => {
    expect(emailInDomain(" Ana@PoliJunior.com.br", "polijunior.com.br")).toBe(true);
    expect(emailInDomain("ana@gmail.com", "polijunior.com.br")).toBe(false);
  });
});
