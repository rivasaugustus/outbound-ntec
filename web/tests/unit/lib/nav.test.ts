import { describe, it, expect } from "vitest";
import type { Access } from "@/lib/auth/access";
import { ALL_APP_ROUTES, hasAppAccess, navFor, sectionForPath } from "@/lib/nav";

const acc = (roles: Access["roles"], isAdmin = false): Access => ({ memberId: "m", isAdmin, cycleId: "c", roles });
const hrefs = (a: Access | null) => navFor(a).flatMap((s) => s.routes.map((r) => r.href));
const ids = (a: Access | null) => navFor(a).map((s) => s.id);

describe("navFor", () => {
  it("hunter: own work, no leadership/config, Retomadas as its own item", () => {
    expect(ids(acc(["HUNTER"]))).toEqual(["inicio", "envios", "retomadas", "conversas", "base", "ats", "modelos"]);
    expect(hrefs(acc(["HUNTER"]))).toEqual(expect.arrayContaining(["/empresas", "/importar"]));
    expect(hrefs(acc(["HUNTER"]))).not.toContain("/conciliacao");
  });

  it("ingressante sees the same as a hunter", () => {
    expect(hrefs(acc(["INGRESSANTE"]))).toEqual(hrefs(acc(["HUNTER"])));
  });

  it("CN: leadership panel and Conciliação, no prospecting pages, no config", () => {
    const h = hrefs(acc(["CN"]));
    expect(h).toEqual(expect.arrayContaining(["/painel", "/evolucao", "/hunters", "/competicao", "/testes-ab", "/conciliacao", "/contatos"]));
    expect(h).not.toEqual(expect.arrayContaining(["/envios"]));
    expect(h).not.toContain("/empresas");
    expect(h).not.toContain("/ciclos");
    expect(h).not.toContain("/pessoas");
  });

  it("LO gets Configuração, GC gets Pessoas e papéis (and not each other's)", () => {
    expect(ids(acc(["LO"]))).toContain("config");
    expect(ids(acc(["LO"]))).not.toContain("pessoas");
    expect(ids(acc(["GC"]))).toContain("pessoas");
    expect(ids(acc(["GC"]))).not.toContain("config");
  });

  it("multiple roles combine (LO + CN + HUNTER)", () => {
    const h = hrefs(acc(["LO", "CN", "HUNTER"]));
    expect(h).toEqual(expect.arrayContaining(["/envios", "/empresas", "/ciclos", "/painel", "/conciliacao"]));
  });

  it("admin without roles sees everything", () => {
    expect(hrefs(acc([], true)).sort()).toEqual([...ALL_APP_ROUTES].sort());
  });

  it("no roles (not admin) or logged out → nothing", () => {
    expect(navFor(acc([]))).toEqual([]);
    expect(navFor(null)).toEqual([]);
    expect(hasAppAccess(acc([]))).toBe(false);
    expect(hasAppAccess(acc([], true))).toBe(true);
  });
});

describe("sectionForPath", () => {
  it("finds the owning section, including sub-paths", () => {
    const nav = navFor(acc(["CN"]));
    expect(sectionForPath(nav, "/evolucao")?.id).toBe("painel");
    expect(sectionForPath(nav, "/contatos/123")?.id).toBe("base");
    expect(sectionForPath(nav, "/ciclos")).toBeUndefined();
  });
});
