import { describe, it, vi, beforeEach, expect, Mock } from "vitest";
import * as svc from "@/backend/services/responses";
import { as, ctx, ID, loggedOut, req } from "../../mocks/access";

vi.mock("@/backend/services/responses", () => ({ createResponse: vi.fn(), undoResponse: vi.fn() }));

import { POST } from "@/backend/api/responses/route";
import { DELETE } from "@/backend/api/responses/[id]/route";

beforeEach(() => vi.clearAllMocks());
const body = { approachId: ID, kind: "POSITIVE", respondedOn: "2026-12-05", originStep: 2 };

describe("/api/responses", () => {
  it("prospectors only; 201 with the caller; body validated", async () => {
    loggedOut();
    expect((await POST(req("x", "POST", body))).status).toBe(401);
    as(["LO"]);
    expect((await POST(req("x", "POST", body))).status).toBe(403);
    as(["HUNTER"]);
    (svc.createResponse as Mock).mockResolvedValue({ status: "CONVERSATION" });
    expect((await POST(req("x", "POST", body))).status).toBe(201);
    expect(svc.createResponse).toHaveBeenCalledWith(body, { memberId: "m" });
    expect((await POST(req("x", "POST", { ...body, kind: "MAYBE" }))).status).toBe(400);
    expect((await POST(req("x", "POST", { ...body, originStep: -1 }))).status).toBe(400);
    expect((await POST(req("x", "POST", { ...body, respondedOn: "05/12/2026" }))).status).toBe(400);
  });
  it("undo", async () => {
    as(["INGRESSANTE"]);
    (svc.undoResponse as Mock).mockResolvedValue({ undone: ID, status: "IN_CADENCE" });
    expect((await DELETE(req("x", "DELETE"), ctx({ id: ID }))).status).toBe(200);
    expect(svc.undoResponse).toHaveBeenCalledWith(ID, { memberId: "m" });
    expect((await DELETE(req("x", "DELETE"), ctx({ id: "x" }))).status).toBe(400);
  });
});
