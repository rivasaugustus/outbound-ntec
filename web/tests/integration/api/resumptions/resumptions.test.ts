import { describe, it, vi, beforeEach, expect, Mock } from "vitest";
import * as svc from "@/backend/services/resumptions";
import { as, ctx, ID, loggedOut, req } from "../../mocks/access";

vi.mock("@/backend/services/resumptions", () => ({ createResumption: vi.fn(), listDueResumptions: vi.fn(), actOnResumption: vi.fn() }));

import { GET, POST } from "@/backend/api/resumptions/route";
import { PATCH } from "@/backend/api/resumptions/[id]/route";

beforeEach(() => vi.clearAllMocks());

describe("/api/resumptions", () => {
  it("list and schedule: prospectors only; reason trimmed, max 300", async () => {
    loggedOut();
    expect((await GET(req("x"))).status).toBe(401);
    as(["CN"]);
    expect((await GET(req("x"))).status).toBe(403);
    as(["HUNTER"]);
    (svc.listDueResumptions as Mock).mockResolvedValue({ today: "2026-12-05", items: [] });
    expect((await GET(req("x"))).status).toBe(200);
    expect(svc.listDueResumptions).toHaveBeenCalledWith("m");
    (svc.createResumption as Mock).mockResolvedValue({ resumption: {}, updated: false });
    expect((await POST(req("x", "POST", { approachId: ID, resumeOn: "2026-12-10", reason: "  férias " }))).status).toBe(201);
    expect(svc.createResumption).toHaveBeenCalledWith({ approachId: ID, resumeOn: "2026-12-10", reason: "férias" }, { memberId: "m" });
    expect((await POST(req("x", "POST", { approachId: ID, resumeOn: "2026-12-10", reason: "x".repeat(301) }))).status).toBe(400);
  });
  it("actions: reschedule needs a date; unknown action → 400", async () => {
    as(["HUNTER"]);
    (svc.actOnResumption as Mock).mockResolvedValue({});
    expect((await PATCH(req("x", "PATCH", { action: "restart" }), ctx({ id: ID }))).status).toBe(200);
    expect(svc.actOnResumption).toHaveBeenCalledWith(ID, { action: "restart" }, { memberId: "m" });
    expect((await PATCH(req("x", "PATCH", { action: "reschedule", resumeOn: "2026-12-12" }), ctx({ id: ID }))).status).toBe(200);
    expect((await PATCH(req("x", "PATCH", { action: "reschedule" }), ctx({ id: ID }))).status).toBe(400);
    expect((await PATCH(req("x", "PATCH", { action: "snooze" }), ctx({ id: ID }))).status).toBe(400);
    expect((await PATCH(req("x", "PATCH", { action: "reopen" }), ctx({ id: ID }))).status).toBe(200);
  });
});
