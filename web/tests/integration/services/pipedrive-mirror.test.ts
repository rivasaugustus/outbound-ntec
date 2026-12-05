import { describe, it, vi, beforeEach, afterEach, expect, Mock } from "vitest";

vi.mock("@/backend/services/db", () => {
  const m = () => ({ findUnique: vi.fn(), findMany: vi.fn(), update: vi.fn(), updateMany: vi.fn(), upsert: vi.fn(), createMany: vi.fn(), deleteMany: vi.fn() });
  const db = { orgConfig: m(), pdDeal: m(), pdDealStage: m(), pdTask: m(), at: m(), member: m(), $transaction: vi.fn() };
  db.$transaction.mockImplementation(async (arg: unknown) => (typeof arg === "function" ? arg(db) : arg));
  return { default: db };
});

import prisma from "@/backend/services/db";
import { syncCards } from "@/backend/services/pipedrive/mirror";

const db = prisma as unknown as Record<string, Record<string, Mock>>;
const NOW = new Date("2026-11-26T18:00:00Z");
const card = (id: number, o: object = {}) => ({
  id, title: `Card ${id}`, pipeline_id: 6, stage_id: 33, status: "open", add_time: "2026-10-22T17:14:01Z", update_time: "2026-11-26T17:55:34Z",
  person_id: 500 + id, label_ids: [34], custom_fields: { C: 28, H: 659 }, ...o,
});
const FIELDS = [{ field_code: "H", options: [{ id: 659, label: "joao.araujo" }] }, { field_code: "C", options: [{ id: 28, label: "Outbound" }] }];
const FLOW = { data: [{ object: "dealChange", data: { field_key: "stage_id", old_value: "31", new_value: "33", log_time: "2026-11-12 19:37:51" } }], additional_data: { pagination: { more_items_in_collection: false } } };
const TASK = { id: 7, subject: "AT - 16h30", type: "meeting", due_date: "2026-11-12", done: true };

let fetchMock: Mock;
const ok = (data: unknown) => new Response(JSON.stringify({ success: true, data }), { status: 200 });
function pipedrive(list: unknown[], extra: unknown[] = []) {
  fetchMock.mockImplementation(async (url: string) => {
    if (url.includes("/v1/deals/")) return new Response(JSON.stringify(FLOW));
    if (url.includes("/deals?pipeline_id=6")) return ok(list);
    if (url.includes("/deals?ids=")) return ok(extra);
    if (url.includes("/dealFields")) return ok(FIELDS);
    if (url.includes("/persons?ids=")) return ok([{ id: 501, custom_fields: { J: " Gerente " } }]);
    if (url.includes("/activities?deal_id=")) return url.includes("deal_id=2&") ? new Response("x", { status: 500 }) : ok([TASK, { ...TASK, id: 8, is_deleted: true }]);
    return new Response("?", { status: 404 });
  });
}

beforeEach(() => {
  vi.clearAllMocks();
  process.env.PIPEDRIVE_API_TOKEN = "tok";
  process.env.PIPEDRIVE_API_URL = "http://pd.test";
  fetchMock = vi.fn();
  vi.stubGlobal("fetch", fetchMock);
  db.orgConfig.findUnique.mockResolvedValue({ pipedrivePipelineId: 6, pipedriveLabelId: 34, pipedriveFieldKeys: { hunter: "H", entryChannel: "C", entryChannelOutboundOption: 28, personJobTitle: "J" } });
  db.pdDeal.findMany.mockResolvedValue([]);
  db.at.findMany.mockResolvedValue([]);
  db.member.findMany.mockResolvedValue([{ id: "joao", login: "joao.araujo", email: "j@p", aliases: [], displayName: "João", pipedriveHunterOptionId: null }]);
});
afterEach(() => { vi.unstubAllGlobals(); delete process.env.PIPEDRIVE_API_TOKEN; delete process.env.PIPEDRIVE_API_URL; });

describe("syncCards", () => {
  it("copies an outbound card with its stage history, tasks (no deleted), member and person job title", async () => {
    pipedrive([card(1)]);
    expect(await syncCards({}, NOW)).toEqual({ copied: 1, remaining: 0, errors: [] });
    const row = db.pdDeal.upsert.mock.calls[0][0].create;
    expect(row).toMatchObject({ dealId: 1, memberId: "joao", isOutbound: true, entryChannel: "Outbound", jobTitle: "Gerente", syncedAt: NOW });
    expect(db.pdDealStage.createMany.mock.calls[0][0].data.map((s: { stageId: number }) => s.stageId)).toEqual([31, 33]);
    expect(db.pdTask.createMany.mock.calls[0][0].data).toEqual([expect.objectContaining({ activityId: 7, dealId: 1, memberId: "joao" })]);
    expect(db.pdTask.deleteMany).toHaveBeenCalledWith({ where: { OR: [{ dealId: 1 }, { activityId: { in: [7] } }] } });
  });
  it("skips cards that are not outbound nor linked, and unchanged ones; brings linked cards from other pipelines", async () => {
    db.pdDeal.findMany.mockResolvedValue([{ dealId: 1, updateTime: new Date("2026-11-26T17:55:34Z") }]);
    db.at.findMany.mockResolvedValue([{ pipedriveDealId: 9 }]);
    pipedrive([card(1), card(3, { label_ids: [286] })], [card(9, { pipeline_id: 2, label_ids: [] })]);
    const r = await syncCards({}, NOW);
    expect(r.copied).toBe(1);
    expect(db.pdDeal.upsert.mock.calls.map((c) => c[0].where.dealId)).toEqual([9]);
    expect(db.pdDeal.upsert.mock.calls[0][0].create.isOutbound).toBe(false);
  });
  it("limit per call: the rest is reported as remaining; one card's error doesn't stop the others", async () => {
    pipedrive([card(1), card(2), card(4)]);
    const r = await syncCards({ limit: 2 }, NOW);
    expect(r).toEqual({ copied: 1, remaining: 1, errors: [{ deal: 2, error: expect.stringMatching(/Pipedrive 500/) }] });
  });
  it("a hunter unknown at copy time is resolved on a later run from the saved field, without fetching the card", async () => {
    pipedrive([card(1, { custom_fields: { C: 28, H: 777 } })]);
    await syncCards({}, NOW);
    expect(db.pdDeal.upsert.mock.calls[0][0].create).toMatchObject({ memberId: null, hunterOptionId: 777, hunterRaw: null });
    vi.clearAllMocks();
    // the member gains that option id; the card didn't change in Pipedrive
    db.member.findMany.mockResolvedValue([{ id: "bia", login: null, email: "b@p", aliases: [], displayName: "Bia", pipedriveHunterOptionId: 777 }]);
    db.pdDeal.findMany.mockImplementation(async ({ where }: { where?: { memberId?: null } }) =>
      where && "memberId" in where ? [{ dealId: 1, hunterOptionId: 777, hunterRaw: null }] : [{ dealId: 1, updateTime: new Date("2026-11-26T17:55:34Z") }]);
    pipedrive([card(1, { custom_fields: { C: 28, H: 777 } })]);
    expect((await syncCards({}, NOW)).copied).toBe(0);
    expect(db.pdDeal.update).toHaveBeenCalledWith({ where: { dealId: 1 }, data: { memberId: "bia" } });
    expect(db.pdTask.updateMany).toHaveBeenCalledWith({ where: { dealId: 1 }, data: { memberId: "bia" } });
    expect(fetchMock.mock.calls.some(([u]) => String(u).includes("/activities"))).toBe(false);
  });
  it("with dealIds (webhook) only those cards are fetched", async () => {
    pipedrive([], [card(1)]);
    await syncCards({ dealIds: [1] }, NOW);
    expect(fetchMock.mock.calls.some(([u]) => String(u).includes("pipeline_id"))).toBe(false);
    expect(fetchMock.mock.calls.some(([u]) => String(u).includes("/deals?ids=1"))).toBe(true);
  });
});
