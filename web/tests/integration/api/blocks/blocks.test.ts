import { describe, it, vi, beforeEach, expect, Mock } from "vitest";
import * as svc from "@/backend/services/company-blocks";
import { as, ctx, ID, loggedOut, req } from "../../mocks/access";

vi.mock("@/backend/services/company-blocks", () => ({ listCompanyBlocks: vi.fn(), createCompanyBlock: vi.fn(), deleteCompanyBlock: vi.fn() }));

import { GET, POST } from "@/backend/api/company-blocks/route";
import { DELETE } from "@/backend/api/company-blocks/[id]/route";

beforeEach(() => vi.clearAllMocks());
const body = { companyName: "Hospital Santa Aurora", reason: "Já é cliente" };

describe("/api/company-blocks", () => {
  it("GET: 401 logged out, 403 hunter, 200 CN", async () => {
    loggedOut();
    expect((await GET(req("x"))).status).toBe(401);
    as(["HUNTER"]);
    expect((await GET(req("x"))).status).toBe(403);
    as(["CN"]);
    (svc.listCompanyBlocks as Mock).mockResolvedValue({ manual: [], automatic: [] });
    expect((await GET(req("x"))).status).toBe(200);
  });

  it("POST: LO only, passes the actor as creator; until parsed", async () => {
    as(["GC"]);
    expect((await POST(req("x", "POST", body))).status).toBe(403);
    as(["LO"]);
    (svc.createCompanyBlock as Mock).mockResolvedValue({ id: ID });
    expect((await POST(req("x", "POST", { ...body, until: "2027-03-01" }))).status).toBe(201);
    expect(svc.createCompanyBlock).toHaveBeenCalledWith({ ...body, until: new Date("2027-03-01T00:00:00.000Z") }, "m");
  });

  it("POST: 400 without reason", async () => {
    as(["LO"]);
    expect((await POST(req("x", "POST", { companyName: "X" }))).status).toBe(400);
  });

  it("DELETE: LO only", async () => {
    as(["CN"]);
    expect((await DELETE(req("x", "DELETE"), ctx({ id: ID }))).status).toBe(403);
    as(["LO"]);
    (svc.deleteCompanyBlock as Mock).mockResolvedValue({});
    expect((await DELETE(req("x", "DELETE"), ctx({ id: ID }))).status).toBe(200);
  });
});
