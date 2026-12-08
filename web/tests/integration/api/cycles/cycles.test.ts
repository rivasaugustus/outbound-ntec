import { describe, it, vi, beforeEach, expect, Mock } from "vitest";
import * as svc from "@/backend/services/cycles";
import { ApiError } from "@/utils/api/server/apiError";
import { as, ctx, ID, loggedOut, req } from "../../mocks/access";

vi.mock("@/backend/services/cycles", () => ({
  listCycles: vi.fn(), getCycle: vi.fn(), createCycle: vi.fn(), updateCycle: vi.fn(), deleteCycle: vi.fn(), cycleMembers: vi.fn(),
  activateCycle: vi.fn(), closeCycle: vi.fn(),
}));

import { GET as list, POST as create } from "@/backend/api/cycles/route";
import { GET as getOne, PATCH, DELETE as del } from "@/backend/api/cycles/[id]/route";
import { GET as members } from "@/backend/api/cycles/[id]/members/route";
import { POST as activate } from "@/backend/api/cycles/[id]/activate/route";
import { POST as close } from "@/backend/api/cycles/[id]/close/route";

const valid = { code: "26.2", name: "Ciclo 26.2", kind: "CYCLE", startsOn: "2026-10-06", endsOn: "2026-12-19" };

describe("/api/cycles", () => {
  beforeEach(() => vi.clearAllMocks());

  it("GET 401 when logged out", async () => {
    loggedOut();
    expect((await list(req("cycles"))).status).toBe(401);
    expect(svc.listCycles).not.toHaveBeenCalled();
  });

  it("GET works for any role (hunter)", async () => {
    as(["HUNTER"]);
    (svc.listCycles as Mock).mockResolvedValue([{ code: "26.2" }]);
    const res = await list(req("cycles"));
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual([{ code: "26.2" }]);
  });

  it.each([["HUNTER"], ["CN"], ["GC"], ["INGRESSANTE"]] as const)("POST 403 for %s (only LO configures)", async (role) => {
    as([role]);
    expect((await create(req("cycles", "POST", valid))).status).toBe(403);
    expect(svc.createCycle).not.toHaveBeenCalled();
  });

  it("POST 201 for LO with dates parsed to UTC midnight", async () => {
    as(["LO"]);
    (svc.createCycle as Mock).mockResolvedValue({ id: ID });
    const res = await create(req("cycles", "POST", valid));
    expect(res.status).toBe(201);
    expect(svc.createCycle).toHaveBeenCalledWith(expect.objectContaining({
      code: "26.2", startsOn: new Date("2026-10-06T00:00:00.000Z"), endsOn: new Date("2026-12-19T00:00:00.000Z"),
    }));
  });

  it("POST admin passes without roles", async () => {
    as([], true);
    (svc.createCycle as Mock).mockResolvedValue({ id: ID });
    expect((await create(req("cycles", "POST", valid))).status).toBe(201);
  });

  it("POST 400 when end is before start", async () => {
    as(["LO"]);
    const res = await create(req("cycles", "POST", { ...valid, endsOn: "2026-10-01" }));
    expect(res.status).toBe(400);
    expect(svc.createCycle).not.toHaveBeenCalled();
  });

  it("POST 400 on malformed JSON and unknown fields", async () => {
    as(["LO"]);
    expect((await create(req("cycles", "POST", "{bad"))).status).toBe(400);
    expect((await create(req("cycles", "POST", { ...valid, status: "ACTIVE" }))).status).toBe(400);
  });

  it("POST 409 when the DB rejects an overlapping period", async () => {
    as(["LO"]);
    (svc.createCycle as Mock).mockRejectedValue({ code: "P2039", meta: { driverAdapterError: { cause: { originalCode: "23P01" } } } });
    const res = await create(req("cycles", "POST", valid));
    expect(res.status).toBe(409);
    expect((await res.json()).error.message).toMatch(/sobrepõem/);
  });
});

describe("/api/cycles/[id]", () => {
  beforeEach(() => vi.clearAllMocks());

  it("GET 400 on invalid id", async () => {
    as(["HUNTER"]);
    expect((await getOne(req("cycles/x"), ctx({ id: "x" }))).status).toBe(400);
  });

  it("GET 404 from the service", async () => {
    as(["HUNTER"]);
    (svc.getCycle as Mock).mockRejectedValue(new ApiError(404, "Ciclo não encontrado"));
    expect((await getOne(req("cycles/x"), ctx({ id: ID }))).status).toBe(404);
  });

  it("PATCH 403 for CN, 200 for LO", async () => {
    as(["CN"]);
    expect((await PATCH(req("cycles/x", "PATCH", { name: "X" }), ctx({ id: ID }))).status).toBe(403);
    as(["LO"]);
    (svc.updateCycle as Mock).mockResolvedValue({ id: ID });
    expect((await PATCH(req("cycles/x", "PATCH", { name: "X" }), ctx({ id: ID }))).status).toBe(200);
  });

  it("PATCH 400 on empty body", async () => {
    as(["LO"]);
    expect((await PATCH(req("cycles/x", "PATCH", {}), ctx({ id: ID }))).status).toBe(400);
  });
});

describe("activate / close", () => {
  beforeEach(() => vi.clearAllMocks());

  it("403 for GC", async () => {
    as(["GC"]);
    expect((await activate(req("x", "POST"), ctx({ id: ID }))).status).toBe(403);
    expect((await close(req("x", "POST"), ctx({ id: ID }))).status).toBe(403);
    expect(svc.activateCycle).not.toHaveBeenCalled();
    expect(svc.closeCycle).not.toHaveBeenCalled();
  });

  it("409 when another period is active", async () => {
    as(["LO"]);
    (svc.activateCycle as Mock).mockRejectedValue(new ApiError(409, "Já existe um período ativo"));
    expect((await activate(req("x", "POST"), ctx({ id: ID }))).status).toBe(409);
  });

  it("409 when the DB unique index (one active) fires", async () => {
    as(["LO"]);
    (svc.activateCycle as Mock).mockRejectedValue({ code: "P2002" });
    expect((await activate(req("x", "POST"), ctx({ id: ID }))).status).toBe(409);
  });

  it("LO closes", async () => {
    as(["LO"]);
    (svc.closeCycle as Mock).mockResolvedValue({ id: ID, status: "CLOSED" });
    expect((await close(req("x", "POST"), ctx({ id: ID }))).status).toBe(200);
  });
});

describe("delete and members", () => {
  beforeEach(() => vi.clearAllMocks());

  it("DELETE is LO only", async () => {
    as(["GC"]);
    expect((await del(req("x", "DELETE"), ctx({ id: ID }))).status).toBe(403);
    as(["LO"]);
    (svc.deleteCycle as Mock).mockResolvedValue({});
    expect((await del(req("x", "DELETE"), ctx({ id: ID }))).status).toBe(200);
  });

  it("members: leadership only", async () => {
    as(["HUNTER"]);
    expect((await members(req("x"), ctx({ id: ID }))).status).toBe(403);
    as(["GC"]);
    (svc.cycleMembers as Mock).mockResolvedValue([]);
    expect((await members(req("x"), ctx({ id: ID }))).status).toBe(200);
  });
});
