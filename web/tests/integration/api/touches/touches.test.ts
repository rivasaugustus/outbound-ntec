import { describe, it, vi, beforeEach, expect, Mock } from "vitest";
import * as svc from "@/backend/services/queue";
import { as, ctx, ID, loggedOut, req } from "../../mocks/access";

vi.mock("@/backend/services/queue", () => ({ getQueue: vi.fn(), markSent: vi.fn(), markFirstTouchSent: vi.fn(), undoTouch: vi.fn() }));

import { GET as queue } from "@/backend/api/touches/queue/route";
import { POST as mark } from "@/backend/api/touches/route";
import { POST as bulk } from "@/backend/api/touches/first-step/route";
import { DELETE as undo } from "@/backend/api/touches/[id]/route";

beforeEach(() => vi.clearAllMocks());

describe("/api/touches", () => {
  it("queue: 401 logged out, 403 for leadership-only, date validated, passes the caller", async () => {
    loggedOut();
    expect((await queue(req("touches/queue"))).status).toBe(401);
    as(["CN"]);
    expect((await queue(req("touches/queue"))).status).toBe(403);
    as(["HUNTER"]);
    (svc.getQueue as Mock).mockResolvedValue({ mode: "today" });
    expect((await queue(req("touches/queue"))).status).toBe(200);
    expect(svc.getQueue).toHaveBeenLastCalledWith("m", undefined);
    await queue(req("touches/queue?date=2026-12-07"));
    expect(svc.getQueue).toHaveBeenLastCalledWith("m", "2026-12-07");
    expect((await queue(req("touches/queue?date=07/12/2026"))).status).toBe(400);
  });

  it("mark sent: 201 with approach and step; 400 on a bad body", async () => {
    as(["INGRESSANTE"]);
    (svc.markSent as Mock).mockResolvedValue({ touch: {}, finished: false, next: null });
    expect((await mark(req("touches", "POST", { approachId: ID, step: 2 }))).status).toBe(201);
    expect(svc.markSent).toHaveBeenCalledWith({ approachId: ID, step: 2 }, { memberId: "m" });
    expect((await mark(req("touches", "POST", { approachId: ID }))).status).toBe(400);
    expect((await mark(req("touches", "POST", { approachId: ID, step: 1, sentOn: "2026-01-01" }))).status).toBe(400);
  });

  it("bulk first step and undo", async () => {
    as(["HUNTER"]);
    (svc.markFirstTouchSent as Mock).mockResolvedValue({ marked: [ID], skipped: 0, step: "LinkedIn 1" });
    expect((await bulk(req("x", "POST", { approachIds: [ID] }))).status).toBe(200);
    expect((await bulk(req("x", "POST", { approachIds: [] }))).status).toBe(400);
    (svc.undoTouch as Mock).mockResolvedValue({ undone: ID, reopened: false });
    expect((await undo(req("x", "DELETE"), ctx({ id: ID }))).status).toBe(200);
    expect(svc.undoTouch).toHaveBeenCalledWith(ID, { memberId: "m" });
    expect((await undo(req("x", "DELETE"), ctx({ id: "x" }))).status).toBe(400);
  });
});
