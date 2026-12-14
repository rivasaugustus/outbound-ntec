import { describe, it, vi, beforeEach, afterEach, expect, Mock } from "vitest";

vi.mock("@/backend/services/db", () => {
  const m = () => ({ findUnique: vi.fn(), findUniqueOrThrow: vi.fn(), findMany: vi.fn(), create: vi.fn(), createMany: vi.fn(), update: vi.fn(), deleteMany: vi.fn() });
  const db = { at: m(), atEvent: m(), pipedriveStage: m(), orgConfig: m(), pipedriveWebhookLog: m(), $transaction: vi.fn(), $queryRaw: vi.fn() };
  db.$transaction.mockImplementation(async (arg: unknown) => (typeof arg === "function" ? arg(db) : arg));
  return { default: db };
});

vi.mock("@/backend/services/pipedrive/mirror", () => ({ syncCards: vi.fn() }));
vi.mock("@/backend/services/pipedrive/import", () => ({ importNewCards: vi.fn() }));

import prisma from "@/backend/services/db";
import { syncCards } from "@/backend/services/pipedrive/mirror";
import { importNewCards } from "@/backend/services/pipedrive/import";
import { importCards, purgeWebhookLog, receiveWebhook, syncAllAts, syncDeal } from "@/backend/services/pipedrive";
import { pdAll } from "@/backend/services/pipedrive/client";

const db = prisma as unknown as Record<string, Record<string, Mock>> & { $queryRaw: Mock };
const NOW = new Date("2026-11-20T12:00:00Z");
const STAGES = [
  { stageId: 108, name: "AT Diag. Agendada", sort: 1, funnelStage: "AT_DIAGNOSTICO_MARCADA" },
  { stageId: 31, name: "AT Diag. Realizada", sort: 2, funnelStage: "AT_DIAGNOSTICO_REALIZADA" },
];
const DEAL = { id: 94331, stage_id: 31, status: "open", lost_reason: null, update_time: "2026-11-19T13:00:00Z", stage_change_time: "2026-11-19T13:00:00Z", lost_time: null };
const TASK_AT = {
  id: 160212, subject: "AT - 16h30 @enzo", type: "meeting", add_time: "2026-11-16T22:34:03Z", update_time: "2026-11-18T20:00:00Z",
  due_date: "2026-11-18", due_time: null, done: true, marked_as_done_time: "2026-11-18T20:00:00Z", outcome: 663,
};
// AT state as the DB holds it: 18/11 16:30 in Brasília, task saved, no stage yet
const AT_ROW = { status: "SCHEDULED", scheduledCurrent: new Date("2026-11-18T19:30:00Z"), pipedriveStageId: null, pipedriveActivities: [{ activityId: 160212 }], events: [] as { pipedriveRef: string }[] };

let fetchMock: Mock;
const reply = (data: unknown, next: string | null = null) => new Response(JSON.stringify({ success: true, data, additional_data: { next_cursor: next } }), { status: 200 });
const pipedrive = (deal = DEAL, acts: unknown[] = [TASK_AT]) =>
  fetchMock.mockImplementation(async (url: string) => (url.includes("/deals/") ? reply(deal) : reply(acts)));

beforeEach(() => {
  vi.clearAllMocks();
  process.env.PIPEDRIVE_API_TOKEN = "tok";
  process.env.PIPEDRIVE_API_URL = "http://pd.test/v2";
  fetchMock = vi.fn();
  vi.stubGlobal("fetch", fetchMock);
  db.pipedriveStage.findMany.mockResolvedValue(STAGES);
  db.orgConfig.findUnique.mockResolvedValue({ timezone: "America/Sao_Paulo", pipedriveFieldKeys: { activityOutcomes: { done: 663, rescheduled: 664, noShow: 665, canceled: 666 } } });
  db.at.findUnique.mockResolvedValue({ id: "at1" });
  db.at.findUniqueOrThrow.mockResolvedValue(AT_ROW);
  db.atEvent.findMany.mockResolvedValue([]);
  db.pipedriveWebhookLog.create.mockResolvedValue({ id: 7 });
});
afterEach(() => { vi.unstubAllGlobals(); delete process.env.PIPEDRIVE_API_TOKEN; delete process.env.PIPEDRIVE_API_URL; });

describe("client", () => {
  it("sends the token header and follows the cursor", async () => {
    fetchMock.mockResolvedValueOnce(reply([1, 2], "c2")).mockResolvedValueOnce(reply([3]));
    expect(await pdAll("/stages?pipeline_id=6")).toEqual([1, 2, 3]);
    expect(fetchMock.mock.calls[0][0]).toBe("http://pd.test/v2/stages?pipeline_id=6&limit=500");
    expect(fetchMock.mock.calls[1][0]).toBe("http://pd.test/v2/stages?pipeline_id=6&limit=500&cursor=c2");
    expect(fetchMock.mock.calls[0][1].headers["x-api-token"]).toBe("tok");
  });
  it("without the token it fails before calling Pipedrive", async () => {
    delete process.env.PIPEDRIVE_API_TOKEN;
    await expect(syncDeal(94331)).rejects.toThrow(/PIPEDRIVE_API_TOKEN/);
    expect(fetchMock).not.toHaveBeenCalled();
  });
});

describe("syncDeal", () => {
  it("locks the AT, logs what changed (task done, stage after the AT) with the origin, refreshes the summary", async () => {
    pipedrive();
    const r = await syncDeal(94331, "PIPEDRIVE_WEBHOOK");
    expect(db.$queryRaw).toHaveBeenCalled();
    const rows = db.atEvent.createMany.mock.calls[0][0];
    expect(rows.skipDuplicates).toBe(true);
    expect(rows.data.every((e: { atId: string; origin: string }) => e.atId === "at1" && e.origin === "PIPEDRIVE_WEBHOOK")).toBe(true);
    expect(rows.data.map((e: { type: string }) => e.type)).toEqual(expect.arrayContaining(["DONE", "PIPEDRIVE_STAGE"]));
    expect(r?.written.length).toBe(rows.data.length);
    expect(db.at.update).toHaveBeenCalled(); // refreshSummary
  });
  it("events another origin already logged (same ref) are not written again", async () => {
    pipedrive();
    await syncDeal(94331);
    const first = db.atEvent.createMany.mock.calls[0][0].data as { pipedriveRef: string }[];
    vi.clearAllMocks();
    db.at.findUnique.mockResolvedValue({ id: "at1" });
    db.at.findUniqueOrThrow.mockResolvedValue({ ...AT_ROW, events: first.map((e) => ({ pipedriveRef: e.pipedriveRef })) });
    db.pipedriveStage.findMany.mockResolvedValue(STAGES);
    expect((await syncDeal(94331, "PIPEDRIVE_SYNC"))?.written).toEqual([]);
    expect(db.atEvent.createMany).not.toHaveBeenCalled();
  });
  it("a card without an AT is ignored", async () => {
    db.at.findUnique.mockResolvedValue(null);
    expect(await syncDeal(1)).toBeNull();
    expect(fetchMock).not.toHaveBeenCalled();
  });
  it("without the AT stage configured it refuses (every card would look before the AT)", async () => {
    db.pipedriveStage.findMany.mockResolvedValue([STAGES[1]]);
    await expect(syncDeal(94331)).rejects.toThrow(/AT_DIAGNOSTICO_MARCADA/);
  });
});

describe("syncAllAts", () => {
  it("scheduled or within 30 days, with a card; one card's error doesn't stop the rest", async () => {
    db.at.findMany.mockResolvedValue([{ id: "a", pipedriveDealId: 1 }, { id: "b", pipedriveDealId: 2 }]);
    fetchMock.mockImplementation(async (url: string) =>
      url.includes("/deals/1") || url.includes("deal_id=1&") ? new Response("x", { status: 500 }) : url.includes("/deals/") ? reply({ ...DEAL, id: 2 }) : reply([TASK_AT]));
    const r = await syncAllAts(NOW);
    expect(db.at.findMany.mock.calls[0][0].where).toEqual({ pipedriveDealId: { not: null }, OR: [{ status: "SCHEDULED" }, { scheduledCurrent: { gte: new Date("2026-10-21T12:00:00Z") } }] });
    expect(r[0]).toMatchObject({ deal: 1, error: expect.stringMatching(/Pipedrive 500/) });
    expect(r[1].deal).toBe(2);
    expect(r[1].error).toBeUndefined();
    expect(db.atEvent.createMany.mock.calls[0][0].data[0].origin).toBe("PIPEDRIVE_SYNC");
  });
  it("dueOnly (every 15 min): scheduled ATs with the meeting in the last 30 days or the next 24 h", async () => {
    db.at.findMany.mockResolvedValue([]);
    await syncAllAts(NOW, 150, { dueOnly: true });
    expect(db.at.findMany.mock.calls[0][0].where).toEqual({
      pipedriveDealId: { not: null }, status: "SCHEDULED", scheduledCurrent: { gte: new Date("2026-10-21T12:00:00Z"), lte: new Date("2026-11-21T12:00:00Z") },
    });
  });
});

describe("importCards", () => {
  it("syncs each new AT's status and copies its card; a sync error is reported, not thrown", async () => {
    (importNewCards as Mock).mockResolvedValue({ created: [94331, 5], waiting: [], errors: [] });
    db.at.findUnique.mockImplementation(async ({ where }: { where: { pipedriveDealId?: number } }) => (where.pipedriveDealId === 94331 ? { id: "a" } : where.pipedriveDealId === 5 ? { id: "b" } : null));
    db.at.findUniqueOrThrow.mockResolvedValue(AT_ROW);
    fetchMock.mockImplementation(async (url: string) => (url.includes("/deals/5") ? new Response("x", { status: 500 }) : url.includes("/deals/") ? reply(DEAL) : reply([TASK_AT])));
    (syncCards as Mock).mockResolvedValue({ copied: 2, remaining: 0, errors: [] });
    const r = await importCards({}, NOW);
    expect(r.errors).toEqual([{ deal: 5, error: expect.stringMatching(/Pipedrive 500/) }]);
    expect(syncCards).toHaveBeenCalledWith({ dealIds: [94331, 5] }, NOW);
  });
});

describe("webhook", () => {
  const BODY = { meta: { action: "change", entity: "activity" }, data: { id: 160212, deal_id: 94331 } };
  it("logs the payload first, syncs the card, copies it and marks the row processed", async () => {
    pipedrive();
    (syncCards as Mock).mockResolvedValue({ copied: 1, remaining: 0, errors: [] });
    expect(await receiveWebhook(BODY, NOW)).toEqual({ deal: 94331, ok: true });
    expect(syncCards).toHaveBeenCalledWith({ dealIds: [94331] }, NOW);
    expect(db.pipedriveWebhookLog.create.mock.calls[0][0].data).toEqual({ event: "change.activity", objectId: 94331, payload: BODY });
    expect(db.pipedriveWebhookLog.update).toHaveBeenCalledWith({ where: { id: 7 }, data: { processedAt: NOW, error: null } });
  });
  it("a failure is stored on the row, not thrown; a failing copy doesn't change the answer", async () => {
    fetchMock.mockResolvedValue(new Response("x", { status: 429 }));
    (syncCards as Mock).mockRejectedValue(new Error("copy failed"));
    expect(await receiveWebhook(BODY, NOW)).toEqual({ deal: 94331, ok: false });
    expect(db.pipedriveWebhookLog.update.mock.calls[0][0].data.error).toMatch(/Pipedrive 429/);
  });
  it("a card without an AT is imported right away", async () => {
    db.at.findUnique.mockResolvedValue(null);
    (importNewCards as Mock).mockResolvedValue({ created: [], waiting: [], errors: [] });
    (syncCards as Mock).mockResolvedValue({ copied: 1, remaining: 0, errors: [] });
    expect(await receiveWebhook(BODY, NOW)).toEqual({ deal: 94331, ok: true });
    expect(importNewCards).toHaveBeenCalledWith({ dealIds: [94331] }, NOW);
  });
  it("a payload with no card is only logged", async () => {
    expect(await receiveWebhook({ meta: { action: "change", entity: "person" }, data: { id: 5 } }, NOW)).toEqual({ deal: null, ok: true });
    expect(fetchMock).not.toHaveBeenCalled();
  });
});

it("purge: webhook rows older than 90 days", async () => {
  db.pipedriveWebhookLog.deleteMany.mockResolvedValue({ count: 3 });
  expect(await purgeWebhookLog(NOW)).toBe(3);
  expect(db.pipedriveWebhookLog.deleteMany).toHaveBeenCalledWith({ where: { receivedAt: { lt: new Date("2026-08-22T12:00:00Z") } } });
});
