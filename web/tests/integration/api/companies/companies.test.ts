import { describe, it, vi, beforeEach, expect, Mock } from "vitest";
import * as svc from "@/backend/services/companies";
import { as, ctx, ID, loggedOut, req } from "../../mocks/access";

vi.mock("@/backend/services/companies", () => ({ listProspections: vi.fn(), registerCompanies: vi.fn(), previewCompanies: vi.fn(), updateCompany: vi.fn(), moveProspections: vi.fn() }));

import { GET, POST } from "@/backend/api/companies/route";
import { POST as preview } from "@/backend/api/companies/preview/route";
import { PATCH } from "@/backend/api/companies/[id]/route";
import { PATCH as move } from "@/backend/api/companies/prospections/route";

beforeEach(() => vi.clearAllMocks());
const batch = { names: ["Acme"], sectorId: ID, weekId: ID };

describe("/api/companies", () => {
  it("GET: own list; another hunter's only for leadership", async () => {
    loggedOut();
    expect((await GET(req("companies"))).status).toBe(401);
    as(["HUNTER"]);
    (svc.listProspections as Mock).mockResolvedValue([]);
    expect((await GET(req("companies"))).status).toBe(200);
    expect(svc.listProspections).toHaveBeenCalledWith({}, "m");
    expect((await GET(req(`companies?memberId=${ID}`))).status).toBe(403);
    as(["CN"]);
    expect((await GET(req(`companies?memberId=${ID}`))).status).toBe(200);
  });

  it("POST: hunters and ingressantes only; passes the member", async () => {
    as(["CN", "LO"]);
    expect((await POST(req("x", "POST", batch))).status).toBe(403);
    as(["INGRESSANTE"]);
    (svc.registerCompanies as Mock).mockResolvedValue([]);
    expect((await POST(req("x", "POST", batch))).status).toBe(201);
    expect(svc.registerCompanies).toHaveBeenCalledWith({ ...batch, gender: "SEM_ARTIGO" }, "m");
  });

  it("POST: 400 without sector, names or week (the hunter chooses it)", async () => {
    as(["HUNTER"]);
    expect((await POST(req("x", "POST", { names: ["Acme"], sectorId: ID }))).status).toBe(400);
    expect((await POST(req("x", "POST", { names: ["Acme"], weekId: ID }))).status).toBe(400);
    expect((await POST(req("x", "POST", { names: [], sectorId: ID }))).status).toBe(400);
  });

  it("preview: prospectors only", async () => {
    as(["GC"]);
    expect((await preview(req("x", "POST", { text: "Acme" }))).status).toBe(403);
    as(["HUNTER"]);
    (svc.previewCompanies as Mock).mockResolvedValue([]);
    expect((await preview(req("x", "POST", { text: "Acme" }))).status).toBe(200);
    expect(svc.previewCompanies).toHaveBeenCalledWith("Acme", "m");
  });

  it("PATCH passes whether the caller is leadership", async () => {
    as(["HUNTER"]);
    (svc.updateCompany as Mock).mockResolvedValue({});
    await PATCH(req("x", "PATCH", { name: "Acme SA" }), ctx({ id: ID }));
    expect(svc.updateCompany).toHaveBeenCalledWith(ID, { name: "Acme SA" }, { memberId: "m", leader: false });
    as(["LO"]);
    await PATCH(req("x", "PATCH", { gender: "FEMININO" }), ctx({ id: ID }));
    expect(svc.updateCompany).toHaveBeenLastCalledWith(ID, { gender: "FEMININO" }, { memberId: "m", leader: true });
  });

  it("PATCH /prospections: moves with the actor; 400 without ids or week", async () => {
    loggedOut();
    expect((await move(req("x", "PATCH", { ids: [ID], weekId: ID }))).status).toBe(401);
    as(["HUNTER"]);
    (svc.moveProspections as Mock).mockResolvedValue({ moved: 1 });
    expect((await move(req("x", "PATCH", { ids: [ID], weekId: ID }))).status).toBe(200);
    expect(svc.moveProspections).toHaveBeenCalledWith({ ids: [ID], weekId: ID }, { memberId: "m", leader: false });
    expect((await move(req("x", "PATCH", { ids: [], weekId: ID }))).status).toBe(400);
    expect((await move(req("x", "PATCH", { ids: [ID] }))).status).toBe(400);
  });
});
