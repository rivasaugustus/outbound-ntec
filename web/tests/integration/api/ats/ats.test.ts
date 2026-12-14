import { describe, it, vi, beforeEach, expect, Mock } from "vitest";
import * as svc from "@/backend/services/ats";
import { as, ctx, ID, loggedOut, req } from "../../mocks/access";

vi.mock("@/backend/services/ats", () => ({
  listAts: vi.fn(), getAt: vi.fn(), listReconciliation: vi.fn(), searchApproaches: vi.fn(), reconcileAt: vi.fn(), setAtHunter: vi.fn(), countReconciliation: vi.fn(),
}));

import { GET as list } from "@/backend/api/ats/route";
import { GET as detail } from "@/backend/api/ats/[id]/route";
import { POST as reconcile } from "@/backend/api/ats/[id]/reconcile/route";
import { PATCH as hunter } from "@/backend/api/ats/[id]/hunter/route";
import { GET as queue } from "@/backend/api/ats/reconciliation/route";
import { GET as queueCount } from "@/backend/api/ats/reconciliation/count/route";
import { GET as search } from "@/backend/api/ats/approaches/route";

beforeEach(() => { vi.clearAllMocks(); });

describe("/api/ats", () => {
  it("list and detail: any logged-in role, scoped by the service; filters parsed", async () => {
    loggedOut();
    expect((await list(req("ats"))).status).toBe(401);
    as(["HUNTER"]);
    (svc.listAts as Mock).mockResolvedValue([]);
    expect((await list(req(`ats?queue=true&status=NO_SHOW&memberId=${ID}`))).status).toBe(200);
    expect(svc.listAts).toHaveBeenCalledWith({ queue: true, status: "NO_SHOW", memberId: ID }, { memberId: "m", leader: false });
    expect((await list(req("ats?status=x"))).status).toBe(400);
    await list(req("ats?period=week"));
    expect((svc.listAts as Mock).mock.calls.at(-1)?.[0]).toEqual({ queue: false, period: "week" });
    expect((await list(req("ats?period=month"))).status).toBe(400);
    await list(req("ats?meeting=next"));
    expect((svc.listAts as Mock).mock.calls.at(-1)?.[0]).toEqual({ queue: false, meeting: "next" });
    expect((await list(req("ats?meeting=later"))).status).toBe(400);
    expect((await list(req("ats?meeting=this&period=week"))).status).toBe(400);
    as(["LO"]);
    (svc.getAt as Mock).mockResolvedValue({ id: ID });
    expect((await detail(req("x"), ctx({ id: ID }))).status).toBe(200);
    expect(svc.getAt).toHaveBeenCalledWith(ID, { memberId: "m", leader: true });
  });
  it("reconciliation: leadership only; link needs an approach id; set hunter; search ≥ 2 letters", async () => {
    as(["HUNTER"]);
    expect((await queue(req("x"))).status).toBe(403);
    expect((await queueCount(req("x"))).status).toBe(403);
    expect((await reconcile(req("x", "POST", { approachId: ID }), ctx({ id: ID }))).status).toBe(403);
    as(["CN"]);
    (svc.listReconciliation as Mock).mockResolvedValue({ items: [], total: 0 });
    expect((await queue(req("x"))).status).toBe(200);
    (svc.countReconciliation as Mock).mockResolvedValue({ total: 2 });
    const count = await queueCount(req("x"));
    expect([count.status, await count.json()]).toEqual([200, { total: 2 }]);
    (svc.reconcileAt as Mock).mockResolvedValue({});
    expect((await reconcile(req("x", "POST", { approachId: ID }), ctx({ id: ID }))).status).toBe(200);
    expect(svc.reconcileAt).toHaveBeenCalledWith(ID, ID, "m");
    expect((await reconcile(req("x", "POST", { approachId: "x" }), ctx({ id: ID }))).status).toBe(400);
    (svc.setAtHunter as Mock).mockResolvedValue({});
    expect((await hunter(req("x", "PATCH", { memberId: ID }), ctx({ id: ID }))).status).toBe(200);
    (svc.searchApproaches as Mock).mockResolvedValue([]);
    expect((await search(req("ats/approaches?q=pe"))).status).toBe(200);
    expect(svc.searchApproaches).toHaveBeenCalledWith("pe");
    expect((await search(req("ats/approaches?q=p"))).status).toBe(400);
  });
});
