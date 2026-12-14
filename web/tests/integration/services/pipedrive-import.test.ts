import { describe, it, vi, beforeEach, afterEach, expect, Mock } from "vitest";

vi.mock("@/backend/services/db", () => {
  const m = () => ({ findUnique: vi.fn(), findMany: vi.fn(), create: vi.fn(), createMany: vi.fn(), updateMany: vi.fn() });
  const db = { orgConfig: m(), at: m(), atEvent: m(), atPipedriveActivity: m(), member: m(), approach: m(), $transaction: vi.fn() };
  db.$transaction.mockImplementation(async (arg: unknown) => (typeof arg === "function" ? arg(db) : arg));
  return { default: db };
});
vi.mock("@/backend/services/ats/shared", () => ({ cycleOn: vi.fn(), linkAt: vi.fn() }));

import prisma from "@/backend/services/db";
import { cycleOn, linkAt } from "@/backend/services/ats/shared";
import { fillMissingCn, importNewCards } from "@/backend/services/pipedrive/import";

const db = prisma as unknown as Record<string, Record<string, Mock>>;
const NOW = new Date("2026-12-15T14:00:00Z");
const SINCE = new Date("2026-12-14T15:00:00.465Z");
const card = (id: number, o: object = {}) => ({
  id, title: "Acme - Maria Souza", pipeline_id: 6, stage_id: 108, status: "open", add_time: "2026-12-15T13:20:00Z", update_time: "2026-12-15T13:22:00Z",
  person_id: 11, org_id: 22, label_ids: [34], custom_fields: { C: 28, H: 659 }, ...o,
});
const AT_TASK = { id: 70, subject: "AT - 10h30 @joao.silva", due_date: "2026-12-18", done: false, add_time: "2026-12-15T13:21:00Z" };
const TP1 = { id: 71, subject: "LinkedIn - TP1", due_date: "2026-12-16", done: false, add_time: "2026-12-15T13:21:00Z" };

let fetchMock: Mock;
const ok = (data: unknown) => new Response(JSON.stringify({ success: true, data }), { status: 200 });
function pipedrive(list: unknown[], acts: Record<number, unknown[] | "error"> = {}) {
  fetchMock.mockImplementation(async (url: string) => {
    if (url.includes("/deals?pipeline_id=6")) return ok(list);
    if (url.includes("/deals?ids=")) return ok(list);
    if (url.includes("/v1/users")) return new Response(JSON.stringify({ success: true, data: [{ id: 501, name: "Sophia Lima", email: "sophia@polijunior.com.br" }] }), { status: 200 });
    if (url.includes("/dealFields")) return ok([{ field_code: "H", options: [{ id: 659, label: "joao.silva" }] }]);
    const m = /activities\?deal_id=(\d+)/.exec(url);
    if (m) { const a = acts[Number(m[1])]; return a === "error" ? new Response("x", { status: 500 }) : ok(a ?? []); }
    return new Response("?", { status: 404 });
  });
}

beforeEach(() => {
  vi.clearAllMocks();
  process.env.PIPEDRIVE_API_TOKEN = "tok";
  process.env.PIPEDRIVE_API_URL = "http://pd.test";
  fetchMock = vi.fn();
  vi.stubGlobal("fetch", fetchMock);
  db.orgConfig.findUnique.mockResolvedValue({ pipedrivePipelineId: 6, pipedriveLabelId: 34, pipedriveFieldKeys: { hunter: "H", entryChannel: "C", entryChannelOutboundOption: 28 }, timezone: "America/Sao_Paulo", atImportFrom: SINCE });
  db.at.findMany.mockResolvedValue([]);
  db.at.create.mockResolvedValue({ id: "at-1" });
  db.atPipedriveActivity.findMany.mockResolvedValue([]);
  db.member.findMany.mockResolvedValue([{ id: "joao", login: "joao.silva", email: "j@p", aliases: [], displayName: "João", pipedriveHunterOptionId: null }]);
  db.approach.findMany.mockResolvedValue([{ id: "ap-1", memberId: "joao", cycleId: "c1", status: "IN_CADENCE", importedAt: new Date(), contactId: "ct", contact: { name: "Maria Souza", company: { name: "Acme" } } }]);
  (cycleOn as Mock).mockResolvedValue("c1");
});
afterEach(() => { vi.unstubAllGlobals(); delete process.env.PIPEDRIVE_API_TOKEN; delete process.env.PIPEDRIVE_API_URL; });

describe("importNewCards", () => {
  it("the CN is the card's owner", async () => {
    db.member.findMany.mockResolvedValue([
      { id: "joao", login: "joao.silva", email: "j@p", aliases: [], displayName: "João", pipedriveHunterOptionId: null, pipedriveUserId: null },
      { id: "sophia", login: "sophia", email: "sophia@polijunior.com.br", aliases: [], displayName: "Sophia", pipedriveHunterOptionId: null, pipedriveUserId: null },
    ]);
    pipedrive([card(1, { owner_id: 501 })], { 1: [AT_TASK] });
    await importNewCards({}, NOW);
    expect(db.at.create.mock.calls[0][0].data).toMatchObject({ hunterId: "joao", cnId: "sophia", cnRaw: "Sophia Lima" });
  });
  it("creates the AT from a new outbound card, with its BOOKED event and tasks, and links the approach", async () => {
    pipedrive([card(1)], { 1: [AT_TASK, TP1] });
    expect(await importNewCards({}, NOW)).toEqual({ created: [1], waiting: [], errors: [] });
    expect(fetchMock.mock.calls[0][0]).toContain(`updated_since=${encodeURIComponent("2026-12-14T15:00:00Z")}`);
    expect(db.at.create.mock.calls[0][0].data).toMatchObject({
      origin: "PIPEDRIVE_SYNC", status: "SCHEDULED", bookedAt: new Date("2026-12-15T13:20:00Z"), scheduledCurrent: new Date("2026-12-18T13:30:00Z"),
      hunterId: "joao", hunterRaw: "joao.silva", cycleId: "c1", prospectNameRaw: "Maria Souza", companyNameRaw: "Acme", channelRaw: "LinkedIn",
      pipedriveDealId: 1, pipedrivePersonId: 11, pipedriveOrgId: 22, pipedriveStageId: 108,
    });
    expect(db.atEvent.create.mock.calls[0][0].data).toMatchObject({ atId: "at-1", type: "BOOKED", origin: "PIPEDRIVE_SYNC" });
    expect(db.atPipedriveActivity.createMany.mock.calls[0][0].data).toEqual([{ atId: "at-1", kind: "at", activityId: 70 }, { atId: "at-1", kind: "tp1", activityId: 71 }]);
    expect(linkAt).toHaveBeenCalledWith(expect.anything(), "at-1", "ap-1", NOW, "America/Sao_Paulo");
  });
  it("skips cards that have an AT, older cards and non-outbound cards, without fetching their tasks", async () => {
    db.at.findMany.mockResolvedValue([{ pipedriveDealId: 1 }]);
    pipedrive([card(1), card(2, { add_time: "2026-12-10T10:00:00Z" }), card(3, { label_ids: [] })]);
    expect(await importNewCards({}, NOW)).toEqual({ created: [], waiting: [], errors: [] });
    expect(db.at.create).not.toHaveBeenCalled();
    expect(fetchMock.mock.calls.some(([u]) => String(u).includes("/activities"))).toBe(false);
  });
  it("a card without the AT task waits; one card's error doesn't stop the others", async () => {
    pipedrive([card(1), card(2), card(3)], { 2: [AT_TASK], 3: "error" });
    const r = await importNewCards({}, NOW);
    expect(r).toEqual({ created: [2], waiting: [{ deal: 1, reason: "sem task da AT com data" }], errors: [{ deal: 3, error: expect.stringMatching(/Pipedrive 500/) }] });
  });
  it("no match → no link (reconciliation queue); unknown hunter → no candidates", async () => {
    db.approach.findMany.mockResolvedValue([]);
    pipedrive([card(1)], { 1: [AT_TASK] });
    await importNewCards({}, NOW);
    expect(linkAt).not.toHaveBeenCalled();
  });
  it("another run created it meanwhile (unique card): not counted, no error", async () => {
    const clash = Object.assign(new Error("unique"), { code: "P2002" });
    db.at.create.mockRejectedValue(clash);
    db.at.findUnique.mockResolvedValue({ id: "other" });
    pipedrive([card(1)], { 1: [AT_TASK] });
    expect(await importNewCards({}, NOW)).toEqual({ created: [], waiting: [], errors: [] });
  });
  it("import off (no atImportFrom) or no pipeline: nothing is fetched", async () => {
    db.orgConfig.findUnique.mockResolvedValue({ pipedrivePipelineId: 6, pipedriveLabelId: 34, pipedriveFieldKeys: {}, timezone: "America/Sao_Paulo", atImportFrom: null });
    expect(await importNewCards({}, NOW)).toEqual({ created: [], waiting: [], errors: [] });
    expect(fetchMock).not.toHaveBeenCalled();
  });
  it("with dealIds (webhook) fetches only those cards", async () => {
    pipedrive([card(5)], { 5: [AT_TASK] });
    expect((await importNewCards({ dealIds: [5] }, NOW)).created).toEqual([5]);
    expect(fetchMock.mock.calls[0][0]).toContain("/deals?ids=5");
  });
});

describe("fillMissingCn", () => {
  it("fills the CN of ATs that came in without one, from the card owner; skips owners without a member already recorded", async () => {
    db.at.findMany.mockResolvedValue([{ id: "a1", pipedriveDealId: 1, cnRaw: null }, { id: "a2", pipedriveDealId: 2, cnRaw: "#777" }]);
    db.member.findMany.mockResolvedValue([{ id: "sophia", login: "sophia", email: "sophia@polijunior.com.br", aliases: [], displayName: "Sophia", pipedriveHunterOptionId: null, pipedriveUserId: null }]);
    db.at.updateMany.mockResolvedValue({ count: 1 });
    pipedrive([card(1, { owner_id: 501 }), card(2, { owner_id: 777 })]);
    expect(await fillMissingCn()).toBe(1);
    expect(db.at.findMany.mock.calls[0][0].where).toEqual({ cnId: null, pipedriveDealId: { not: null } });
    expect(db.at.updateMany).toHaveBeenCalledTimes(1);
    expect(db.at.updateMany).toHaveBeenCalledWith({ where: { id: "a1", cnId: null }, data: { cnId: "sophia", cnRaw: "Sophia Lima" } });
  });
  it("nothing missing → no Pipedrive call", async () => {
    db.at.findMany.mockResolvedValue([]);
    expect(await fillMissingCn()).toBe(0);
    expect(fetchMock).not.toHaveBeenCalled();
  });
});
