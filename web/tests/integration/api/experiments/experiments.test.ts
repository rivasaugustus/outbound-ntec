import { describe, it, vi, beforeEach, expect, Mock } from "vitest";
import * as svc from "@/backend/services/experiments";
import { as, ctx, ID, loggedOut, req } from "../../mocks/access";

vi.mock("@/backend/services/experiments", () => ({ listExperiments: vi.fn(), createExperiment: vi.fn(), getExperiment: vi.fn(), updateExperiment: vi.fn(), deleteExperiment: vi.fn() }));

import * as list from "@/backend/api/experiments/route";
import * as one from "@/backend/api/experiments/[id]/route";

const ID2 = "7a1c2b8e-3a4d-4e5f-9a7b-1c2d3e4f5a6b";
const body = { name: "Abertura com pergunta", startWeekId: ID, endWeekId: ID2, variants: { A: [ID], B: [ID2] } };

beforeEach(() => vi.clearAllMocks());

describe("/api/experiments", () => {
  it("read: leadership; hunters 403; logged out 401", async () => {
    (svc.listExperiments as Mock).mockResolvedValue({ today: "", items: [] });
    loggedOut();
    expect((await list.GET(req("experiments"))).status).toBe(401);
    as(["HUNTER"]);
    expect((await list.GET(req("experiments"))).status).toBe(403);
    as(["CN"]);
    expect((await list.GET(req(`experiments?cycleId=${ID}`))).status).toBe(200);
    expect(svc.listExperiments).toHaveBeenCalledWith({ cycleId: ID });
    (svc.getExperiment as Mock).mockResolvedValue({ id: ID });
    expect((await one.GET(req("x"), ctx({ id: ID }))).status).toBe(200);
  });
  it("write: LO only; validates; a hunter in both variants → 400", async () => {
    (svc.createExperiment as Mock).mockResolvedValue({ id: ID });
    as(["CN"]);
    expect((await list.POST(req("experiments", "POST", body))).status).toBe(403);
    as(["LO"]);
    expect((await list.POST(req("experiments", "POST", body))).status).toBe(201);
    expect(svc.createExperiment).toHaveBeenCalledWith({ ...body });
    expect((await list.POST(req("experiments", "POST", { ...body, variants: { A: [ID], B: [ID] } }))).status).toBe(400);
    expect((await list.POST(req("experiments", "POST", { ...body, name: "" }))).status).toBe(400);
    // variants default to empty
    await list.POST(req("experiments", "POST", { name: "x", startWeekId: ID, endWeekId: ID }));
    expect((svc.createExperiment as Mock).mock.calls.at(-1)?.[0].variants).toEqual({ A: [], B: [] });
  });
  it("patch / delete: LO only; empty patch → 400", async () => {
    (svc.updateExperiment as Mock).mockResolvedValue({ id: ID });
    (svc.deleteExperiment as Mock).mockResolvedValue({ deleted: ID });
    as(["GC"]);
    expect((await one.PATCH(req("x", "PATCH", { status: "FINISHED" }), ctx({ id: ID }))).status).toBe(403);
    as(["LO"]);
    expect((await one.PATCH(req("x", "PATCH", { status: "FINISHED", conclusion: "B venceu" }), ctx({ id: ID }))).status).toBe(200);
    expect(svc.updateExperiment).toHaveBeenCalledWith(ID, { status: "FINISHED", conclusion: "B venceu" });
    expect((await one.PATCH(req("x", "PATCH", {}), ctx({ id: ID }))).status).toBe(400);
    expect((await one.DELETE(req("x", "DELETE"), ctx({ id: ID }))).status).toBe(200);
    expect((await one.DELETE(req("x", "DELETE"), ctx({ id: "bad" }))).status).toBe(400);
  });
});
