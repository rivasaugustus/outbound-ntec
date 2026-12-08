import { describe, it, expect } from "vitest";
import type { Access } from "@/lib/auth/access";
import { routeDecision } from "@/lib/route-guard";

const s = (roles: Access["roles"], isAdmin = false) => ({ access: { memberId: "m", isAdmin, cycleId: "c", roles } as Access });

describe("routeDecision", () => {
  it("logged out: only /login is open", () => {
    expect(routeDecision("/login", null)).toBeNull();
    for (const p of ["/", "/inicio", "/envios", "/aguardando", "/qualquer"]) expect(routeDecision(p, null)).toBe("/login");
  });

  it("logged in without roles: only /aguardando (and /logout); no loop", () => {
    const none = s([]);
    expect(routeDecision("/aguardando", none)).toBeNull();
    expect(routeDecision("/logout", none)).toBeNull();
    for (const p of ["/", "/login", "/inicio", "/ciclos"]) expect(routeDecision(p, none)).toBe("/aguardando");
    expect(routeDecision("/aguardando", { access: null })).toBeNull();
  });

  it("with a role: /, /login and /aguardando go home; home is open (no loop)", () => {
    const hunter = s(["HUNTER"]);
    for (const p of ["/", "/login", "/aguardando"]) expect(routeDecision(p, hunter)).toBe("/inicio");
    expect(routeDecision("/inicio", hunter)).toBeNull();
  });

  it("app pages outside the person's roles go home", () => {
    expect(routeDecision("/ciclos", s(["HUNTER"]))).toBe("/inicio");
    expect(routeDecision("/envios", s(["CN"]))).toBe("/inicio");
    expect(routeDecision("/ciclos", s(["LO"]))).toBeNull();
    expect(routeDecision("/contatos/abc", s(["HUNTER"]))).toBeNull();
  });

  it("admin without roles gets in everywhere", () => {
    expect(routeDecision("/pessoas", s([], true))).toBeNull();
    expect(routeDecision("/aguardando", s([], true))).toBe("/inicio");
  });

  it("unknown paths pass through (404 page)", () => {
    expect(routeDecision("/nao-existe", s(["HUNTER"]))).toBeNull();
  });

  it("component gallery is open only when enabled (not production)", () => {
    expect(routeDecision("/componentes", null, { galleryEnabled: true })).toBeNull();
    expect(routeDecision("/componentes", null)).toBe("/login");
    expect(routeDecision("/componentes", s(["HUNTER"]), { galleryEnabled: false })).toBeNull(); // falls through: page 404s in prod
  });
});
