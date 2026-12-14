import { describe, it, vi, beforeEach, afterEach, expect, Mock } from "vitest";
import { NextRequest } from "next/server";
import * as svc from "@/backend/services/pipedrive";

vi.mock("@/backend/services/pipedrive", () => ({ receiveWebhook: vi.fn(), syncAllAts: vi.fn(), purgeWebhookLog: vi.fn(), syncCards: vi.fn(), importCards: vi.fn() }));

import { POST as webhook } from "@/backend/api/public/pipedrive/webhook/route";
import { GET as cron } from "@/backend/api/public/pipedrive/sincronizar/route";
import { POST as syncNow } from "@/backend/api/pipedrive/sync/route";
import { GET as importNow } from "@/backend/api/public/pipedrive/importar/route";
import { as, loggedOut, req } from "../../mocks/access";

const basic = (u: string, p: string) => `Basic ${Buffer.from(`${u}:${p}`).toString("base64")}`;
const hook = (body: string, auth: string | null = basic("pd", "senha")) =>
  new NextRequest("http://localhost:3000/api/public/pipedrive/webhook", { method: "POST", body, headers: { "Content-Type": "application/json", ...(auth ? { Authorization: auth } : {}) } });
const cronReq = (auth: string | null = "Bearer c") => new NextRequest("http://localhost:3000/api/public/pipedrive/sincronizar", { headers: auth ? { Authorization: auth } : {} });

beforeEach(() => {
  vi.clearAllMocks();
  Object.assign(process.env, { PIPEDRIVE_WEBHOOK_USER: "pd", PIPEDRIVE_WEBHOOK_PASSWORD: "senha", CRON_SECRET: "c" });
});
afterEach(() => { for (const k of ["PIPEDRIVE_WEBHOOK_USER", "PIPEDRIVE_WEBHOOK_PASSWORD", "CRON_SECRET"]) delete process.env[k]; });

describe("/api/public/pipedrive/webhook", () => {
  it("503 names the variables when missing; 401 with wrong or no credentials", async () => {
    delete process.env.PIPEDRIVE_WEBHOOK_PASSWORD;
    const r = await webhook(hook("{}"));
    expect(r.status).toBe(503);
    expect((await r.json()).erro).toMatch(/PIPEDRIVE_WEBHOOK_PASSWORD/);
    process.env.PIPEDRIVE_WEBHOOK_PASSWORD = "senha";
    expect((await webhook(hook("{}", null))).status).toBe(401);
    expect((await webhook(hook("{}", basic("pd", "x")))).status).toBe(401);
    expect(svc.receiveWebhook).not.toHaveBeenCalled();
  });
  it("200 always once authenticated: bad JSON, success and a thrown error", async () => {
    expect((await webhook(hook("{nope"))).status).toBe(200);
    (svc.receiveWebhook as Mock).mockResolvedValue({ deal: 1, ok: true });
    const ok = await webhook(hook(JSON.stringify({ meta: { entity: "deal", id: 1 } })));
    expect([ok.status, await ok.json()]).toEqual([200, { deal: 1, ok: true }]);
    (svc.receiveWebhook as Mock).mockRejectedValue(new Error("db down"));
    expect((await webhook(hook("{}"))).status).toBe(200);
  });
});

describe("/api/public/pipedrive/sincronizar (cron)", () => {
  it("503 without CRON_SECRET, 401 with a wrong bearer", async () => {
    delete process.env.CRON_SECRET;
    expect((await cron(cronReq())).status).toBe(503);
    process.env.CRON_SECRET = "c";
    expect((await cron(cronReq("Bearer x"))).status).toBe(401);
    expect(svc.syncAllAts).not.toHaveBeenCalled();
  });
  it("syncs, purges and reports per-card errors", async () => {
    (svc.syncAllAts as Mock).mockResolvedValue([{ deal: 1, written: ["DONE", "PIPEDRIVE_STAGE"] }, { deal: 2, written: [], error: "Pipedrive 500" }]);
    (svc.purgeWebhookLog as Mock).mockResolvedValue(4);
    (svc.syncCards as Mock).mockResolvedValue({ copied: 3, remaining: 0, errors: [] });
    const r = await cron(cronReq());
    expect(await r.json()).toEqual({ ok: true, ats: 2, events: 2, purged: 4, errors: [{ card: 2, erro: "Pipedrive 500" }], cards: { copied: 3, remaining: 0, errors: [] } });
    expect(svc.syncCards).toHaveBeenCalledWith({ limit: 150 });
  });
  it("a failing card copy doesn't lose the AT sync", async () => {
    (svc.syncAllAts as Mock).mockResolvedValue([]);
    (svc.purgeWebhookLog as Mock).mockResolvedValue(0);
    (svc.syncCards as Mock).mockRejectedValue(new Error("Pipedrive 429"));
    const r = await cron(cronReq());
    expect([r.status, (await r.json()).cards]).toEqual([200, { erro: "Pipedrive 429" }]);
  });
});

describe("/api/pipedrive/sync (Sincronizar agora)", () => {
  it("401 logged out, 403 for hunter, ok for leadership", async () => {
    loggedOut();
    expect((await syncNow(req("pipedrive/sync", "POST"))).status).toBe(401);
    as(["HUNTER"]);
    expect((await syncNow(req("pipedrive/sync", "POST"))).status).toBe(403);
    as(["LO"]);
    (svc.syncCards as Mock).mockResolvedValue({ copied: 0, remaining: 0, errors: [] });
    (svc.importCards as Mock).mockResolvedValue({ created: [7], waiting: [], errors: [] });
    const r = await syncNow(req("pipedrive/sync", "POST"));
    expect([r.status, await r.json()]).toEqual([200, { copied: 0, remaining: 0, errors: [], atsCreated: 1 }]);
    expect(svc.syncCards).toHaveBeenCalledWith({ limit: 100 });
    expect(svc.importCards).toHaveBeenCalled();
    vi.spyOn(console, "error").mockImplementation(() => {});
    (svc.importCards as Mock).mockRejectedValue(new Error("Pipedrive 429"));
    const failed = await syncNow(req("pipedrive/sync", "POST"));
    expect([failed.status, (await failed.json()).atsCreated]).toEqual([200, null]);
  });
});

describe("/api/public/pipedrive/importar (every 15 min, GitHub Actions)", () => {
  const importReq = (auth: string | null = "Bearer c") => new NextRequest("http://localhost:3000/api/public/pipedrive/importar", { headers: auth ? { Authorization: auth } : {} });
  it("503 without CRON_SECRET, 401 with a wrong or missing bearer", async () => {
    delete process.env.CRON_SECRET;
    expect((await importNow(importReq())).status).toBe(503);
    process.env.CRON_SECRET = "c";
    expect((await importNow(importReq("Bearer x"))).status).toBe(401);
    expect((await importNow(importReq(null))).status).toBe(401);
    expect(svc.importCards).not.toHaveBeenCalled();
  });
  it("imports the new cards, then syncs the ATs, and reports both", async () => {
    (svc.importCards as Mock).mockResolvedValue({ created: [7, 8], waiting: [{ deal: 9, reason: "sem task da AT com data" }], errors: [], cnPreenchidos: 3 });
    (svc.syncAllAts as Mock).mockResolvedValue([{ deal: 7, written: ["DONE"] }, { deal: 2, written: [], error: "Pipedrive 500" }]);
    const r = await importNow(importReq());
    expect([r.status, await r.json()]).toEqual([200, {
      ok: true, criadas: 2, aguardando: [{ deal: 9, reason: "sem task da AT com data" }], erros: [], cnPreenchidos: 3, ats: 2, eventos: 1, errosAts: [{ card: 2, erro: "Pipedrive 500" }],
    }]);
    expect((svc.syncAllAts as Mock).mock.calls[0][2]).toEqual({ dueOnly: true });
  });
  it("500 with the message when the import fails", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    (svc.importCards as Mock).mockRejectedValue(new Error("PIPEDRIVE_API_TOKEN não configurado"));
    const r = await importNow(importReq());
    expect([r.status, (await r.json()).erro]).toEqual([500, "PIPEDRIVE_API_TOKEN não configurado"]);
  });
});
