import { describe, it, vi, beforeEach, expect, Mock } from "vitest";
import * as svc from "@/backend/services/members";
import { as, ctx, ID, loggedOut, req } from "../../mocks/access";

vi.mock("@/backend/services/members", () => ({
  listMembers: vi.fn(), createMember: vi.fn(), updateMember: vi.fn(), setRoles: vi.fn(), memberAvatars: vi.fn(),
}));

import { GET, POST } from "@/backend/api/members/route";
import { PATCH } from "@/backend/api/members/[id]/route";
import { PUT } from "@/backend/api/members/[id]/roles/route";

const person = { email: "Nova.Pessoa@polijunior.com.br", displayName: "Nova Pessoa", roles: ["HUNTER", "HUNTER"] };

describe("/api/members", () => {
  beforeEach(() => vi.clearAllMocks());

  it("GET 401 logged out, 403 for hunter, 200 for CN", async () => {
    loggedOut();
    expect((await GET(req("members"))).status).toBe(401);
    as(["HUNTER"]);
    expect((await GET(req("members"))).status).toBe(403);
    expect(svc.listMembers).not.toHaveBeenCalled();
    as(["CN"]);
    (svc.listMembers as Mock).mockResolvedValue({ cycle: {}, members: [] });
    expect((await GET(req("members"))).status).toBe(200);
    expect(svc.listMembers).toHaveBeenCalledWith(undefined);
  });

  it("GET passes cycleId and rejects a bad one", async () => {
    as(["LO"]);
    (svc.listMembers as Mock).mockResolvedValue({ cycle: {}, members: [] });
    await GET(req(`members?cycleId=${ID}`));
    expect(svc.listMembers).toHaveBeenCalledWith(ID);
    expect((await GET(req("members?cycleId=x"))).status).toBe(400);
  });

  it.each([["CN"], ["HUNTER"]] as const)("POST 403 for %s (only GC and LO manage people)", async (role) => {
    as([role]);
    expect((await POST(req("members", "POST", person))).status).toBe(403);
    expect(svc.createMember).not.toHaveBeenCalled();
  });

  it("POST 201 for GC: e-mail normalized, roles deduplicated", async () => {
    as(["GC"]);
    (svc.createMember as Mock).mockResolvedValue({ id: ID });
    expect((await POST(req("members", "POST", person))).status).toBe(201);
    expect(svc.createMember).toHaveBeenCalledWith(expect.objectContaining({ email: "nova.pessoa@polijunior.com.br", roles: ["HUNTER"] }));
  });

  it("POST 400 for an e-mail outside the allowed domain", async () => {
    as(["GC"]);
    const res = await POST(req("members", "POST", { ...person, email: "ana@gmail.com" }));
    expect(res.status).toBe(400);
    expect((await res.json()).error.message).toMatch(/polijunior\.com\.br/);
  });

  it("POST 409 on duplicate e-mail", async () => {
    as(["GC"]);
    (svc.createMember as Mock).mockRejectedValue({ code: "P2002" });
    expect((await POST(req("members", "POST", person))).status).toBe(409);
  });
});

describe("/api/members/[id] and roles", () => {
  beforeEach(() => vi.clearAllMocks());

  it("PATCH 403 for CN; GC and LO pass their own member id as actor", async () => {
    as(["CN"]);
    expect((await PATCH(req("x", "PATCH", { active: false }), ctx({ id: ID }))).status).toBe(403);
    as(["LO"]);
    (svc.updateMember as Mock).mockResolvedValue({ id: ID });
    expect((await PATCH(req("x", "PATCH", { active: false }), ctx({ id: ID }))).status).toBe(200);
    as(["GC"]);
    (svc.updateMember as Mock).mockResolvedValue({ id: ID });
    expect((await PATCH(req("x", "PATCH", { active: false }), ctx({ id: ID }))).status).toBe(200);
    expect(svc.updateMember).toHaveBeenCalledWith(ID, { active: false }, "m");
  });

  it("PATCH 400 when trying to change the e-mail", async () => {
    as(["GC"]);
    expect((await PATCH(req("x", "PATCH", { email: "x@polijunior.com.br" }), ctx({ id: ID }))).status).toBe(400);
  });

  it("PUT roles: 403 for CN, 200 for LO and GC, 400 for an unknown role", async () => {
    as(["CN"]);
    expect((await PUT(req("x", "PUT", { roles: ["HUNTER"] }), ctx({ id: ID }))).status).toBe(403);
    (svc.setRoles as Mock).mockResolvedValue({ roles: ["HUNTER"] });
    as(["LO"]);
    expect((await PUT(req("x", "PUT", { roles: ["HUNTER"] }), ctx({ id: ID }))).status).toBe(200);
    as(["GC"]);
    expect((await PUT(req("x", "PUT", { roles: ["HUNTER"] }), ctx({ id: ID }))).status).toBe(200);
    expect(svc.setRoles).toHaveBeenCalledWith(ID, ["HUNTER"], undefined, "m");
    expect((await PUT(req("x", "PUT", { roles: ["ADMIN"] }), ctx({ id: ID }))).status).toBe(400);
  });
});

describe("/api/members/avatars", () => {
  it("401 logged out; any logged-in role gets the photos", async () => {
    const { GET: AVATARS } = await import("@/backend/api/members/avatars/route");
    loggedOut();
    expect((await AVATARS(req("members/avatars"))).status).toBe(401);
    expect(svc.memberAvatars).not.toHaveBeenCalled();
    (svc.memberAvatars as Mock).mockResolvedValue({ a: "https://x" });
    for (const role of ["HUNTER", "INGRESSANTE", "CN", "LO", "GC"] as const) {
      as([role]);
      const res = await AVATARS(req("members/avatars"));
      expect(res.status).toBe(200);
      expect(await res.json()).toEqual({ a: "https://x" });
    }
  });
});
