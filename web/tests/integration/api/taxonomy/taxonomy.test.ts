import { describe, it, vi, beforeEach, expect, Mock } from "vitest";
import * as sectors from "@/backend/services/sectors";
import * as sizes from "@/backend/services/company-sizes";
import * as personas from "@/backend/services/personas";
import { as, ctx, ID, loggedOut, req } from "../../mocks/access";

vi.mock("@/backend/services/sectors", () => ({ listSectors: vi.fn(), createSector: vi.fn(), updateSector: vi.fn(), deleteSector: vi.fn() }));
vi.mock("@/backend/services/company-sizes", () => ({ listCompanySizes: vi.fn(), createCompanySize: vi.fn(), updateCompanySize: vi.fn(), deleteCompanySize: vi.fn() }));
vi.mock("@/backend/services/personas", () => ({ listPersonas: vi.fn(), updatePersona: vi.fn(), replacePersonaRules: vi.fn(), suggestPersonaFor: vi.fn() }));

import * as sectorsRoute from "@/backend/api/sectors/route";
import * as sectorRoute from "@/backend/api/sectors/[id]/route";
import * as sizesRoute from "@/backend/api/company-sizes/route";
import * as sizeRoute from "@/backend/api/company-sizes/[id]/route";
import * as personasRoute from "@/backend/api/personas/route";
import * as personaRoute from "@/backend/api/personas/[id]/route";
import * as rulesRoute from "@/backend/api/personas/rules/route";
import * as suggestRoute from "@/backend/api/personas/suggest/route";

beforeEach(() => vi.clearAllMocks());

describe("reads are open to any logged-in role", () => {
  it.each([
    ["sectors", () => sectorsRoute.GET(req("sectors")), sectors.listSectors],
    ["company-sizes", () => sizesRoute.GET(req("company-sizes")), sizes.listCompanySizes],
    ["personas", () => personasRoute.GET(req("personas")), personas.listPersonas],
  ])("%s: 401 logged out, 200 for hunter", async (_n, call, svc) => {
    loggedOut();
    expect((await call()).status).toBe(401);
    as(["HUNTER"]);
    (svc as Mock).mockResolvedValue([]);
    expect((await call()).status).toBe(200);
  });
});

describe("writes are LO only", () => {
  const cases: [string, () => Promise<Response>, Mock][] = [
    ["POST sector", () => sectorsRoute.POST(req("x", "POST", { name: "Saúde" })), sectors.createSector as Mock],
    ["PATCH sector", () => sectorRoute.PATCH(req("x", "PATCH", { active: false }), ctx({ id: ID })), sectors.updateSector as Mock],
    ["DELETE sector", () => sectorRoute.DELETE(req("x", "DELETE"), ctx({ id: ID })), sectors.deleteSector as Mock],
    ["POST size", () => sizesRoute.POST(req("x", "POST", { code: "medio", label: "Médio" })), sizes.createCompanySize as Mock],
    ["PATCH size", () => sizeRoute.PATCH(req("x", "PATCH", { sort: 2 }), ctx({ id: ID })), sizes.updateCompanySize as Mock],
    ["DELETE size", () => sizeRoute.DELETE(req("x", "DELETE"), ctx({ id: ID })), sizes.deleteCompanySize as Mock],
    ["PATCH persona", () => personaRoute.PATCH(req("x", "PATCH", { label: "C-Level" }), ctx({ id: ID })), personas.updatePersona as Mock],
    ["PUT rules", () => rulesRoute.PUT(req("x", "PUT", { rules: [{ personaId: ID, pattern: "\\bceo\\b", priority: 1 }] })), personas.replacePersonaRules as Mock],
  ];

  it.each(cases)("%s: 403 for CN and GC, ok for LO", async (_n, call, svc) => {
    for (const role of ["CN", "GC", "HUNTER"] as const) {
      as([role]);
      expect((await call()).status).toBe(403);
    }
    expect(svc).not.toHaveBeenCalled();
    as(["LO"]);
    svc.mockResolvedValue({});
    expect((await call()).status).toBeLessThan(300);
    expect(svc).toHaveBeenCalled();
  });
});

describe("validation", () => {
  it("rejects an invalid regex, duplicate priorities and a bad size code", async () => {
    as(["LO"]);
    const bad = await rulesRoute.PUT(req("x", "PUT", { rules: [{ personaId: ID, pattern: "(ceo", priority: 1 }] }));
    expect(bad.status).toBe(400);
    expect((await bad.json()).error.message).toMatch(/inválida/);
    const dup = { personaId: ID, pattern: "a", priority: 1 };
    expect((await rulesRoute.PUT(req("x", "PUT", { rules: [dup, { ...dup, pattern: "b" }] }))).status).toBe(400);
    expect((await sizesRoute.POST(req("x", "POST", { code: "Médio!", label: "Médio" }))).status).toBe(400);
    expect(personas.replacePersonaRules).not.toHaveBeenCalled();
  });

  it("persona: isDefault can only be set to true", async () => {
    as(["LO"]);
    expect((await personaRoute.PATCH(req("x", "PATCH", { isDefault: false }), ctx({ id: ID }))).status).toBe(400);
  });

  it("sector pain ([DOR_DO_SETOR]): trimmed, empty clears it, max 500", async () => {
    as(["LO"]);
    (sectors.updateSector as Mock).mockResolvedValue({});
    expect((await sectorRoute.PATCH(req("x", "PATCH", { pain: "  a fila sem previsibilidade " }), ctx({ id: ID }))).status).toBe(200);
    expect((sectors.updateSector as Mock).mock.calls.at(-1)?.[1]).toEqual({ pain: "a fila sem previsibilidade" });
    await sectorRoute.PATCH(req("x", "PATCH", { pain: "   " }), ctx({ id: ID }));
    expect((sectors.updateSector as Mock).mock.calls.at(-1)?.[1]).toEqual({ pain: null });
    expect((await sectorRoute.PATCH(req("x", "PATCH", { pain: "x".repeat(501) }), ctx({ id: ID }))).status).toBe(400);
  });

  it("409 when the DB says the sector name already exists under that parent", async () => {
    as(["LO"]);
    (sectors.createSector as Mock).mockRejectedValue({ code: "P2002" });
    expect((await sectorsRoute.POST(req("x", "POST", { name: "Saúde" }))).status).toBe(409);
  });
});

describe("suggest", () => {
  it("any logged-in role can test; defaults jobTitle to empty", async () => {
    as(["HUNTER"]);
    (personas.suggestPersonaFor as Mock).mockResolvedValue({ code: "c_level", label: "C-Level", source: "jobTitle" });
    const res = await suggestRoute.POST(req("x", "POST", { headline: "CEO na Acme" }));
    expect(res.status).toBe(200);
    expect(personas.suggestPersonaFor).toHaveBeenCalledWith("", "CEO na Acme");
  });
});
