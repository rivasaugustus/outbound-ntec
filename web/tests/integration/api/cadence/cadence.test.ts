import { describe, it, vi, beforeEach, expect, Mock } from "vitest";
import * as cadence from "@/backend/services/cadence";
import * as templates from "@/backend/services/message-templates";
import { as, ctx, ID, loggedOut, req } from "../../mocks/access";

vi.mock("@/backend/services/cadence", () => ({ getCadence: vi.fn(), saveCadence: vi.fn() }));
vi.mock("@/backend/services/message-templates", () => ({
  listTemplates: vi.fn(), saveTemplate: vi.fn(), templateHistory: vi.fn(), resolveTemplates: vi.fn(), deactivateTemplate: vi.fn(),
}));

import * as stepsRoute from "@/backend/api/cadence-steps/route";
import * as templatesRoute from "@/backend/api/message-templates/route";
import * as historyRoute from "@/backend/api/message-templates/history/route";
import * as resolveRoute from "@/backend/api/message-templates/resolve/route";
import * as templateRoute from "@/backend/api/message-templates/[id]/route";

const steps = [
  { step: 1, label: "LinkedIn 1", channel: "LINKEDIN", offsetBusinessDays: 0 },
  { step: 2, label: "WhatsApp 1", channel: "WHATSAPP", offsetBusinessDays: 1 },
];
beforeEach(() => vi.clearAllMocks());

describe("/api/cadence-steps", () => {
  it("GET: 401 logged out, 200 for hunter", async () => {
    loggedOut();
    expect((await stepsRoute.GET(req("x"))).status).toBe(401);
    as(["HUNTER"]);
    (cadence.getCadence as Mock).mockResolvedValue({ steps: [], inProgress: 0 });
    expect((await stepsRoute.GET(req("x"))).status).toBe(200);
  });

  it("PUT: LO only; active defaults to true", async () => {
    as(["CN"]);
    expect((await stepsRoute.PUT(req("x", "PUT", { steps }))).status).toBe(403);
    as(["LO"]);
    (cadence.saveCadence as Mock).mockResolvedValue({});
    expect((await stepsRoute.PUT(req("x", "PUT", { steps }))).status).toBe(200);
    expect(cadence.saveCadence).toHaveBeenCalledWith({ steps: steps.map((s) => ({ ...s, active: true })) });
  });

  it("PUT: 400 when steps are not 1..n in order, or none is active", async () => {
    as(["LO"]);
    expect((await stepsRoute.PUT(req("x", "PUT", { steps: [steps[1], steps[0]] }))).status).toBe(400);
    expect((await stepsRoute.PUT(req("x", "PUT", { steps: [{ ...steps[0], active: false }] }))).status).toBe(400);
    expect(cadence.saveCadence).not.toHaveBeenCalled();
  });
});

describe("/api/message-templates", () => {
  it("GET parses filters; 'null' means the default combination", async () => {
    as(["HUNTER"]);
    (templates.listTemplates as Mock).mockResolvedValue([]);
    expect((await templatesRoute.GET(req(`message-templates?step=2&sectorId=null&personaId=${ID}`))).status).toBe(200);
    expect(templates.listTemplates).toHaveBeenCalledWith({ step: 2, sectorId: "null", personaId: ID });
    expect((await templatesRoute.GET(req("message-templates?step=abc"))).status).toBe(400);
  });

  it("POST: LO only, 201; empty body → 400", async () => {
    const body = { step: 1, sectorId: ID, body: "Oi [FIRST NAME]" };
    as(["GC"]);
    expect((await templatesRoute.POST(req("x", "POST", body))).status).toBe(403);
    as(["LO"]);
    (templates.saveTemplate as Mock).mockResolvedValue({ id: ID, version: 4 });
    expect((await templatesRoute.POST(req("x", "POST", body))).status).toBe(201);
    expect((await templatesRoute.POST(req("x", "POST", { ...body, body: "  " }))).status).toBe(400);
  });

  it("history and resolve are readable by anyone logged in; step is required for history", async () => {
    as(["INGRESSANTE"]);
    (templates.templateHistory as Mock).mockResolvedValue([]);
    (templates.resolveTemplates as Mock).mockResolvedValue([]);
    expect((await historyRoute.GET(req(`x?step=1&sectorId=${ID}`))).status).toBe(200);
    expect((await historyRoute.GET(req("x"))).status).toBe(400);
    expect((await resolveRoute.GET(req(`x?sectorId=${ID}&personaId=${ID}`))).status).toBe(200);
    expect(templates.resolveTemplates).toHaveBeenCalledWith({ sectorId: ID, personaId: ID });
  });

  it("DELETE (deactivate): LO only", async () => {
    as(["HUNTER"]);
    expect((await templateRoute.DELETE(req("x", "DELETE"), ctx({ id: ID }))).status).toBe(403);
    as(["LO"]);
    (templates.deactivateTemplate as Mock).mockResolvedValue({});
    expect((await templateRoute.DELETE(req("x", "DELETE"), ctx({ id: ID }))).status).toBe(200);
  });
});
