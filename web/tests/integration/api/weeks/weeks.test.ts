import { describe, it, vi, beforeEach, expect, Mock } from "vitest";
import * as svc from "@/backend/services/weeks";
import { as, ctx, ID, loggedOut, req } from "../../mocks/access";

vi.mock("@/backend/services/weeks", () => ({
  listWeeks: vi.fn(), createWeek: vi.fn(), updateWeek: vi.fn(), deleteWeek: vi.fn(),
}));

import { GET, POST } from "@/backend/api/cycles/[id]/weeks/route";
import { PATCH, DELETE } from "@/backend/api/weeks/[id]/route";

const week = { startsOn: "2026-11-24", endsOn: "2026-11-28", meetingOn: "2026-12-01", companyTarget: 10, atTarget: 12 };

describe("/api/cycles/[id]/weeks", () => {
  beforeEach(() => vi.clearAllMocks());

  it("GET 401 logged out, 200 for hunter", async () => {
    loggedOut();
    expect((await GET(req("x"), ctx({ id: ID }))).status).toBe(401);
    as(["HUNTER"]);
    (svc.listWeeks as Mock).mockResolvedValue([]);
    expect((await GET(req("x"), ctx({ id: ID }))).status).toBe(200);
    expect(svc.listWeeks).toHaveBeenCalledWith(ID);
  });

  it("POST 403 for CN, 201 for LO", async () => {
    as(["CN"]);
    expect((await POST(req("x", "POST", week), ctx({ id: ID }))).status).toBe(403);
    expect(svc.createWeek).not.toHaveBeenCalled();
    as(["LO"]);
    (svc.createWeek as Mock).mockResolvedValue({ id: ID });
    expect((await POST(req("x", "POST", week), ctx({ id: ID }))).status).toBe(201);
  });

  it("POST 400 on negative targets", async () => {
    as(["LO"]);
    expect((await POST(req("x", "POST", { ...week, atTarget: -1 }), ctx({ id: ID }))).status).toBe(400);
  });
});

describe("/api/weeks/[id]", () => {
  beforeEach(() => vi.clearAllMocks());

  it("PATCH 403 for hunter, 200 for LO", async () => {
    as(["HUNTER"]);
    expect((await PATCH(req("x", "PATCH", { atTarget: 10 }), ctx({ id: ID }))).status).toBe(403);
    as(["LO"]);
    (svc.updateWeek as Mock).mockResolvedValue({ id: ID });
    expect((await PATCH(req("x", "PATCH", { atTarget: 10 }), ctx({ id: ID }))).status).toBe(200);
    expect(svc.updateWeek).toHaveBeenCalledWith(ID, { atTarget: 10 });
  });

  it("DELETE 409 when the week is in use (FK)", async () => {
    as(["LO"]);
    (svc.deleteWeek as Mock).mockRejectedValue({ code: "P2003" });
    expect((await DELETE(req("x", "DELETE"), ctx({ id: ID }))).status).toBe(409);
  });
});
