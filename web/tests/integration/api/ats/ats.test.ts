import { describe, it, vi, beforeEach, afterEach, expect, Mock } from "vitest";
import { NextRequest } from "next/server";
import * as svc from "@/backend/services/ats";
import { as, ctx, ID, loggedOut, req } from "../../mocks/access";

vi.mock("@/backend/services/ats", () => ({
  handleSkill: vi.fn(), listAts: vi.fn(), getAt: vi.fn(), listReconciliation: vi.fn(), searchApproaches: vi.fn(), reconcileAt: vi.fn(), setAtHunter: vi.fn(), countReconciliation: vi.fn(),
}));

import { POST as skill } from "@/backend/api/public/ats/route";
import { GET as list } from "@/backend/api/ats/route";
import { GET as detail } from "@/backend/api/ats/[id]/route";
import { POST as reconcile } from "@/backend/api/ats/[id]/reconcile/route";
import { PATCH as hunter } from "@/backend/api/ats/[id]/hunter/route";
import { GET as queue } from "@/backend/api/ats/reconciliation/route";
import { GET as queueCount } from "@/backend/api/ats/reconciliation/count/route";
import { GET as search } from "@/backend/api/ats/approaches/route";

const skillReq = (body: unknown, token: string | null = "s3cret") =>
  new NextRequest("http://localhost:3000/api/public/ats", {
    method: "POST", body: typeof body === "string" ? body : JSON.stringify(body),
    headers: { "Content-Type": "application/json", ...(token ? { Authorization: `Bearer ${token}` } : {}) },
  });
const MARCAR = { acao: "marcar", card: 94413, empresa: "Perplan", prospect: "Lucas Verdolini", agendada: "2026-11-20 15:00" };

beforeEach(() => { vi.clearAllMocks(); process.env.ATS_INGEST_TOKEN = "s3cret"; });
afterEach(() => { delete process.env.ATS_INGEST_TOKEN; });

describe("/api/public/ats (skill, old contract)", () => {
  it("503 names the variable when the deploy lacks it; 401 without or with a wrong token", async () => {
    delete process.env.ATS_INGEST_TOKEN;
    const r = await skill(skillReq(MARCAR));
    expect(r.status).toBe(503);
    expect((await r.json()).erro).toMatch(/ATS_INGEST_TOKEN/);
    process.env.ATS_INGEST_TOKEN = "s3cret";
    expect((await skill(skillReq(MARCAR, null))).status).toBe(401);
    expect((await skill(skillReq(MARCAR, "errado"))).status).toBe(401);
    expect(svc.handleSkill).not.toHaveBeenCalled();
  });
  it("400 with { ok: false, erro } for bad JSON and missing fields", async () => {
    const bad = await skill(skillReq("{nope"));
    expect(bad.status).toBe(400);
    expect(await bad.json()).toEqual({ ok: false, erro: "Corpo JSON inválido." });
    const missing = await skill(skillReq({ acao: "marcar", empresa: "X" }));
    expect(await missing.json()).toEqual({ ok: false, erro: "Campos obrigatórios: card, prospect, agendada (AAAA-MM-DD HH:MM, Brasília)." });
  });
  it("passes the parsed request and returns the service's status and body; 500 keeps the shape", async () => {
    (svc.handleSkill as Mock).mockResolvedValue({ status: 201, corpo: { ok: true, ja_existia: false, card: 94413 } });
    const r = await skill(skillReq(MARCAR));
    expect(r.status).toBe(201);
    expect(await r.json()).toEqual({ ok: true, ja_existia: false, card: 94413 });
    expect((svc.handleSkill as Mock).mock.calls[0][0]).toMatchObject({ acao: "marcar", card: 94413, agendada: "2026-11-20T15:00:00-03:00" });
    vi.spyOn(console, "error").mockImplementation(() => {});
    (svc.handleSkill as Mock).mockRejectedValue(new Error("db down"));
    const err = await skill(skillReq(MARCAR));
    expect(err.status).toBe(500);
    expect(await err.json()).toEqual({ ok: false, erro: "Erro interno ao gravar." });
  });
});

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
