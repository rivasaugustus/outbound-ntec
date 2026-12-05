import { describe, it, vi, beforeEach, afterEach, expect, Mock } from "vitest";
import { NextRequest } from "next/server";
import * as svc from "@/backend/services/pipedrive";

vi.mock("@/backend/services/pipedrive", () => ({ receiveWebhook: vi.fn(), syncAllAts: vi.fn(), purgeWebhookLog: vi.fn() }));

import { POST as webhook } from "@/backend/api/public/pipedrive/webhook/route";
import { GET as cron } from "@/backend/api/public/pipedrive/sincronizar/route";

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
    const r = await cron(cronReq());
    expect(await r.json()).toEqual({ ok: true, ats: 2, events: 2, purged: 4, errors: [{ card: 2, erro: "Pipedrive 500" }] });
  });
});
