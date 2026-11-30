import { describe, it, vi, beforeEach, expect, Mock } from "vitest";
import * as svc from "@/backend/services/holidays";
import { as, ctx, loggedOut, req } from "../../mocks/access";

vi.mock("@/backend/services/holidays", () => ({ listHolidays: vi.fn(), createHoliday: vi.fn(), deleteHoliday: vi.fn() }));

import { GET, POST } from "@/backend/api/holidays/route";
import { DELETE } from "@/backend/api/holidays/[date]/route";

describe("/api/holidays", () => {
  beforeEach(() => vi.clearAllMocks());

  it("GET 401 logged out; hunter reads with year filter", async () => {
    loggedOut();
    expect((await GET(req("holidays"))).status).toBe(401);
    as(["HUNTER"]);
    (svc.listHolidays as Mock).mockResolvedValue([]);
    expect((await GET(req("holidays?year=2026"))).status).toBe(200);
    expect(svc.listHolidays).toHaveBeenCalledWith(2026);
  });

  it("GET 400 on invalid year", async () => {
    as(["HUNTER"]);
    expect((await GET(req("holidays?year=abc"))).status).toBe(400);
  });

  it("POST 403 for GC, 201 for LO, 409 on duplicate", async () => {
    const body = { date: "2026-12-25", name: "Natal" };
    as(["GC"]);
    expect((await POST(req("holidays", "POST", body))).status).toBe(403);
    as(["LO"]);
    (svc.createHoliday as Mock).mockResolvedValue(body);
    expect((await POST(req("holidays", "POST", body))).status).toBe(201);
    (svc.createHoliday as Mock).mockRejectedValue({ code: "P2002" });
    expect((await POST(req("holidays", "POST", body))).status).toBe(409);
  });

  it("DELETE 400 on bad date, 200 for LO", async () => {
    as(["LO"]);
    expect((await DELETE(req("x", "DELETE"), ctx({ date: "25-12-2026" }))).status).toBe(400);
    (svc.deleteHoliday as Mock).mockResolvedValue({});
    expect((await DELETE(req("x", "DELETE"), ctx({ date: "2026-12-25" }))).status).toBe(200);
    expect(svc.deleteHoliday).toHaveBeenCalledWith(new Date("2026-12-25T00:00:00.000Z"));
  });
});
