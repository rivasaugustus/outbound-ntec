import { describe, it, vi, beforeEach, expect, Mock } from "vitest";
import * as metrics from "@/backend/services/metrics";
import { as, ID, loggedOut, req } from "../../mocks/access";

vi.mock("@/backend/services/metrics", () => ({ getWeekPanel: vi.fn() }));

import * as weekRoute from "@/backend/api/metrics/week/route";

beforeEach(() => vi.clearAllMocks());

describe("GET /api/metrics/week", () => {
  it("401 logged out; 403 for prospectors; ok for leadership and admin", async () => {
    (metrics.getWeekPanel as Mock).mockResolvedValue({ today: "2026-12-09", week: null });
    loggedOut();
    expect((await weekRoute.GET(req("metrics/week"))).status).toBe(401);
    for (const role of ["HUNTER", "INGRESSANTE"] as const) {
      as([role]);
      expect((await weekRoute.GET(req("metrics/week"))).status).toBe(403);
    }
    expect(metrics.getWeekPanel).not.toHaveBeenCalled();
    for (const roles of [["CN"], ["LO"], ["GC"]] as const) {
      as([...roles]);
      expect((await weekRoute.GET(req("metrics/week"))).status).toBe(200);
    }
    as([], true);
    expect((await weekRoute.GET(req("metrics/week"))).status).toBe(200);
  });

  it("passes the header's week and cycle; rejects a bad id", async () => {
    as(["LO"]);
    (metrics.getWeekPanel as Mock).mockResolvedValue({ today: "2026-12-09", week: null });
    await weekRoute.GET(req(`metrics/week?weekId=${ID}&cycleId=${ID}`));
    expect(metrics.getWeekPanel).toHaveBeenCalledWith({ weekId: ID, cycleId: ID });
    expect((await weekRoute.GET(req("metrics/week?weekId=x"))).status).toBe(400);
  });
});
