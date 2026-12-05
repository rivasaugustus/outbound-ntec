import { describe, it, vi, beforeEach, expect, Mock } from "vitest";
import * as svc from "@/backend/services/conversations";
import { as, ctx, ID, loggedOut, req } from "../../mocks/access";

vi.mock("@/backend/services/conversations", () => ({ listConversations: vi.fn(), closeConversation: vi.fn(), reopenConversation: vi.fn() }));

import { GET } from "@/backend/api/conversations/route";
import { POST as close } from "@/backend/api/conversations/[id]/close/route";
import { POST as reopen } from "@/backend/api/conversations/[id]/reopen/route";

beforeEach(() => vi.clearAllMocks());

describe("/api/conversations", () => {
  it("list and close: prospectors only, with the caller", async () => {
    loggedOut();
    expect((await GET(req("x"))).status).toBe(401);
    as(["GC"]);
    expect((await close(req("x", "POST"), ctx({ id: ID }))).status).toBe(403);
    as(["HUNTER"]);
    (svc.listConversations as Mock).mockResolvedValue({ items: [] });
    expect((await GET(req("x"))).status).toBe(200);
    expect(svc.listConversations).toHaveBeenCalledWith("m");
    (svc.closeConversation as Mock).mockResolvedValue({ closed: ID });
    expect((await close(req("x", "POST"), ctx({ id: ID }))).status).toBe(200);
    expect(svc.closeConversation).toHaveBeenCalledWith(ID, { memberId: "m" });
    (svc.reopenConversation as Mock).mockResolvedValue({ reopened: ID });
    expect((await reopen(req("x", "POST"), ctx({ id: ID }))).status).toBe(200);
    expect(svc.reopenConversation).toHaveBeenCalledWith(ID, { memberId: "m" });
  });
});
