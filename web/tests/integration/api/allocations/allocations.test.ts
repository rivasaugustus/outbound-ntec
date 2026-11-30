import { describe, it, vi, beforeEach, expect, Mock } from "vitest";
import * as svc from "@/backend/services/allocations";
import { as, ctx, ID, loggedOut, req } from "../../mocks/access";

vi.mock("@/backend/services/allocations", () => ({
  listAllocations: vi.fn(), setAllocation: vi.fn(), removeAllocation: vi.fn(), copyAllocations: vi.fn(),
}));

import { GET } from "@/backend/api/weeks/[id]/allocations/route";
import { POST as copy } from "@/backend/api/weeks/[id]/allocations/copy/route";
import { PUT, DELETE } from "@/backend/api/weeks/[id]/allocations/[memberId]/route";

const SECTOR = "7a1c2b8e-3a4d-4e5f-9a7b-1c2d3e4f5a6b";

describe("allocations routes", () => {
  beforeEach(() => vi.clearAllMocks());

  it("GET 401 logged out, 200 for hunter", async () => {
    loggedOut();
    expect((await GET(req("x"), ctx({ id: ID }))).status).toBe(401);
    as(["HUNTER"]);
    (svc.listAllocations as Mock).mockResolvedValue([]);
    expect((await GET(req("x"), ctx({ id: ID }))).status).toBe(200);
  });

  it("PUT 403 for GC, 200 for LO", async () => {
    as(["GC"]);
    expect((await PUT(req("x", "PUT", { sectorId: SECTOR }), ctx({ id: ID, memberId: ID }))).status).toBe(403);
    expect(svc.setAllocation).not.toHaveBeenCalled();
    as(["LO"]);
    (svc.setAllocation as Mock).mockResolvedValue({});
    expect((await PUT(req("x", "PUT", { sectorId: SECTOR }), ctx({ id: ID, memberId: ID }))).status).toBe(200);
    expect(svc.setAllocation).toHaveBeenCalledWith(ID, ID, { sectorId: SECTOR });
  });

  it("PUT 400 on bad member id or missing sector", async () => {
    as(["LO"]);
    expect((await PUT(req("x", "PUT", { sectorId: SECTOR }), ctx({ id: ID, memberId: "x" }))).status).toBe(400);
    expect((await PUT(req("x", "PUT", {}), ctx({ id: ID, memberId: ID }))).status).toBe(400);
  });

  it("PUT 400 when the DB sector trigger raises (P0001)", async () => {
    as(["LO"]);
    (svc.setAllocation as Mock).mockRejectedValue({ code: "P2039", meta: { driverAdapterError: { cause: { originalCode: "P0001" } } } });
    expect((await PUT(req("x", "PUT", { sectorId: SECTOR }), ctx({ id: ID, memberId: ID }))).status).toBe(400);
  });

  it("DELETE and copy are LO only", async () => {
    as(["CN"]);
    expect((await DELETE(req("x", "DELETE"), ctx({ id: ID, memberId: ID }))).status).toBe(403);
    expect((await copy(req("x", "POST", { fromWeekId: ID }), ctx({ id: ID }))).status).toBe(403);
    as(["LO"]);
    (svc.copyAllocations as Mock).mockResolvedValue([]);
    expect((await copy(req("x", "POST", { fromWeekId: SECTOR }), ctx({ id: ID }))).status).toBe(200);
    expect(svc.copyAllocations).toHaveBeenCalledWith(ID, SECTOR);
  });
});
