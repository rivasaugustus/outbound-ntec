import { describe, it, vi, beforeEach, expect, Mock } from "vitest";
import * as svc from "@/backend/services/calendar";
import { as, ID, loggedOut, req } from "../../mocks/access";

vi.mock("@/backend/services/calendar", () => ({ getAvailability: vi.fn() }));

import { GET } from "@/backend/api/calendar/availability/route";

describe("/api/calendar/availability", () => {
  beforeEach(() => { vi.clearAllMocks(); (svc.getAvailability as Mock).mockResolvedValue({ days: [] }); });

  it("401 logged out; 403 for someone still waiting for a role", async () => {
    loggedOut();
    expect((await GET(req("calendar/availability"))).status).toBe(401);
    as([]);
    expect((await GET(req("calendar/availability"))).status).toBe(403);
    expect(svc.getAvailability).not.toHaveBeenCalled();
  });

  it("a hunter gets their own; another hunter's is 403", async () => {
    as(["HUNTER"]);
    expect((await GET(req("calendar/availability"))).status).toBe(200);
    expect(svc.getAvailability).toHaveBeenCalledWith("m");
    expect((await GET(req(`calendar/availability?memberId=${ID}`))).status).toBe(403);
    expect(svc.getAvailability).toHaveBeenCalledTimes(1);
  });

  it("leadership may pass a hunter; a bad id is 400", async () => {
    as(["CN"]);
    expect((await GET(req(`calendar/availability?memberId=${ID}`))).status).toBe(200);
    expect(svc.getAvailability).toHaveBeenCalledWith(ID);
    expect((await GET(req("calendar/availability?memberId=x"))).status).toBe(400);
  });
});
