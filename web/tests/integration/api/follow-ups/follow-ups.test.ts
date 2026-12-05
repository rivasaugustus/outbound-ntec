import { describe, it, vi, beforeEach, expect, Mock } from "vitest";
import * as svc from "@/backend/services/conversations";
import { as, ctx, ID, loggedOut, req } from "../../mocks/access";

vi.mock("@/backend/services/conversations", () => ({ listFollowUps: vi.fn(), createFollowUp: vi.fn(), updateFollowUp: vi.fn(), deleteFollowUp: vi.fn() }));

import { GET, POST } from "@/backend/api/follow-ups/route";
import { DELETE, PATCH } from "@/backend/api/follow-ups/[id]/route";

beforeEach(() => vi.clearAllMocks());

describe("/api/follow-ups", () => {
  it("list (optionally by approach) and create; title required", async () => {
    loggedOut();
    expect((await GET(req("follow-ups"))).status).toBe(401);
    as(["HUNTER"]);
    (svc.listFollowUps as Mock).mockResolvedValue([]);
    expect((await GET(req("follow-ups"))).status).toBe(200);
    expect(svc.listFollowUps).toHaveBeenLastCalledWith({ memberId: "m" }, undefined);
    await GET(req(`follow-ups?approachId=${ID}`));
    expect(svc.listFollowUps).toHaveBeenLastCalledWith({ memberId: "m" }, ID);
    (svc.createFollowUp as Mock).mockResolvedValue({});
    expect((await POST(req("x", "POST", { approachId: ID, title: "Ligar", dueOn: "2026-12-08" }))).status).toBe(201);
    expect((await POST(req("x", "POST", { approachId: ID, title: "  ", dueOn: "2026-12-08" }))).status).toBe(400);
  });
  it("edit/tick and delete; empty patch → 400; leadership → 403", async () => {
    as(["LO"]);
    expect((await PATCH(req("x", "PATCH", { done: true }), ctx({ id: ID }))).status).toBe(403);
    as(["INGRESSANTE"]);
    (svc.updateFollowUp as Mock).mockResolvedValue({});
    expect((await PATCH(req("x", "PATCH", { done: true }), ctx({ id: ID }))).status).toBe(200);
    expect(svc.updateFollowUp).toHaveBeenCalledWith(ID, { done: true }, { memberId: "m" });
    expect((await PATCH(req("x", "PATCH", {}), ctx({ id: ID }))).status).toBe(400);
    (svc.deleteFollowUp as Mock).mockResolvedValue({ deleted: ID });
    expect((await DELETE(req("x", "DELETE"), ctx({ id: ID }))).status).toBe(200);
  });
});
