import { describe, it, vi, beforeEach, afterEach, expect, Mock } from "vitest";

// processDeal (plan 003): cases 3, 4, 5 and 6 of the plan, with a fake Pipedrive (fetch) and a fake DB.
vi.mock("@/backend/services/db", () => {
  const m = () => ({ findUnique: vi.fn(), findUniqueOrThrow: vi.fn(), findFirst: vi.fn(), findMany: vi.fn(), create: vi.fn(), createMany: vi.fn(), update: vi.fn(), upsert: vi.fn(), deleteMany: vi.fn() });
  const db = { at: m(), atEvent: m(), atPipedriveActivity: m(), pipedriveStage: m(), orgConfig: m(), pipedriveAtSync: m(), pipedriveSyncRun: m(), pipedriveWebhookLog: m(), member: m(), $transaction: vi.fn(), $queryRaw: vi.fn() };
  db.$transaction.mockImplementation(async (arg: unknown) => (typeof arg === "function" ? arg(db) : arg));
  return { default: db };
});
vi.mock("@/backend/services/ats/skill", () => ({ gravarMarcacao: vi.fn() }));
vi.mock("@/backend/services/ats/shared", () => ({ refreshSummary: vi.fn() }));
vi.mock("@/backend/services/pipedrive/mirror", () => ({ syncCards: vi.fn() }));

import prisma from "@/backend/services/db";
import { gravarMarcacao } from "@/backend/services/ats/skill";
import { processDeal, reconcileAts } from "@/backend/services/pipedrive/at-sync";

const db = prisma as unknown as Record<string, Record<string, Mock>>;
const HUNTER = "2e9e1edaa8c01d43869bc9e949a5873ba2163ca4", CANAL = "97d0502cc2b489986844a93b374656e5acf179e1", SUB = "4fd6987bdbb61585b82d4fe99ed0cf6cbb2b2218";
const DEAL = { id: 9001, title: "Empresa Exemplo - Fulana Souza", pipeline_id: 6, stage_id: 108, status: "open", owner_id: 77, person_id: 501, org_id: 601, label_ids: [34], add_time: "2026-11-23T13:00:00Z", update_time: "2026-11-23T13:00:00Z", custom_fields: { [HUNTER]: 1234, [CANAL]: 28, [SUB]: 191 } };
const FICHA = { id: 1, content: "Ficha de AT - Empresa Exemplo<br>Nome do prospect: Fulana Souza<br>Canal de Contato: LinkedIn<br>Por que prospectou? Frota própria.<br>@Sophia", add_time: "2026-11-23T13:01:00Z", active_flag: true };
const AT_TASK = { id: 15, subject: "AT - 9h30 @joao.silva", type: "meeting", due_date: "2026-11-26", due_time: null, done: false, add_time: "2026-11-23T13:02:00Z", update_time: "2026-11-23T13:02:00Z" };
const NOW = new Date("2026-11-23T13:05:00Z");

let pd: { deal: object; acts: object[]; notes: object[] };
let fetchMock: Mock;
const v2 = (data: unknown) => new Response(JSON.stringify({ success: true, data, additional_data: { next_cursor: null } }), { status: 200 });
const v1 = (data: unknown) => new Response(JSON.stringify({ success: true, data, additional_data: { pagination: { more_items_in_collection: false } } }), { status: 200 });

beforeEach(() => {
  vi.clearAllMocks();
  Object.assign(process.env, { PIPEDRIVE_API_TOKEN: "tok", PIPEDRIVE_API_URL: "http://pd.test/v2", PIPEDRIVE_AT_AUTO_SINCE: "2026-11-01" });
  pd = { deal: DEAL, acts: [], notes: [FICHA] };
  fetchMock = vi.fn(async (url: string) => {
    if (url.includes("/notes")) return v1(pd.notes);
    if (url.includes("/deals/")) return v2(pd.deal);
    if (url.includes("/activities")) return v2(pd.acts);
    if (url.includes("/persons/")) return v2({ id: 501, name: "Fulana Souza" });
    if (url.includes("/organizations/")) return v2({ id: 601, name: "Empresa Exemplo" });
    if (url.includes("/dealFields")) return v2([{ field_code: HUNTER, options: [{ id: 1234, label: "joao.silva" }] }]);
    throw new Error(`unexpected ${url}`);
  });
  vi.stubGlobal("fetch", fetchMock);
  db.orgConfig.findUnique.mockResolvedValue({ pipedrivePipelineId: 6, pipedriveLabelId: 34, timezone: "America/Sao_Paulo", pipedriveFieldKeys: { hunter: HUNTER, entryChannel: CANAL, entryChannelOutboundOption: 28, suborigem: SUB, suborigemChannels: { 191: "linkedin" } } });
  db.pipedriveStage.findFirst.mockResolvedValue({ stageId: 108 });
  db.pipedriveStage.findMany.mockResolvedValue([{ stageId: 108, name: "AT Diag. Agendada", sort: 1, funnelStage: "AT_DIAGNOSTICO_MARCADA" }, { stageId: 31, name: "AT Diag. Realizada", sort: 2, funnelStage: "AT_DIAGNOSTICO_REALIZADA" }]);
  db.member.findMany.mockResolvedValue([
    { id: "cn-sophia", login: "sophia.labadessa", email: "sophia.labadessa@polijunior.com.br", aliases: [], displayName: "Sophia Labadessa", pipedriveUserId: 77, pipedriveHunterOptionId: null },
    { id: "joao", login: "joao", email: "joao.silva@polijunior.com.br", aliases: [], displayName: "João Silva", pipedriveUserId: null, pipedriveHunterOptionId: 1234 },
  ]);
  db.at.findUnique.mockResolvedValue(null);
  db.pipedriveAtSync.findUnique.mockResolvedValue(null);
});
afterEach(() => { vi.unstubAllGlobals(); for (const k of ["PIPEDRIVE_API_TOKEN", "PIPEDRIVE_API_URL", "PIPEDRIVE_AT_AUTO_SINCE"]) delete process.env[k]; });

const lastState = () => (db.pipedriveAtSync.upsert as Mock).mock.calls.at(-1)?.[0].create;

describe("a new card", () => {
  it("case 3: before its tasks → pending with the reason; after the AT task → registered once, with the card's creation as booking time", async () => {
    expect(await processDeal(9001, "PIPEDRIVE_WEBHOOK", undefined, NOW)).toMatchObject({ state: "PENDING", reason: expect.stringContaining("sem task") });
    expect(lastState()).toMatchObject({ dealId: 9001, state: "PENDING" });
    expect(gravarMarcacao).not.toHaveBeenCalled();

    pd.acts = [AT_TASK];
    (gravarMarcacao as Mock).mockResolvedValue({ status: 201, corpo: { ok: true, ja_existia: false, hunter_com_conta: true } });
    db.at.findUnique.mockResolvedValueOnce(null).mockResolvedValue({ id: "at1" });
    expect(await processDeal(9001, "PIPEDRIVE_WEBHOOK", undefined, NOW)).toMatchObject({ state: "REGISTERED", issues: [] });
    expect(gravarMarcacao).toHaveBeenCalledTimes(1);
    const [pedido, opts] = (gravarMarcacao as Mock).mock.calls[0];
    expect(pedido).toMatchObject({ card: 9001, hunter: "joao.silva", cn: "sophia.labadessa", canal: "LinkedIn", empresa: "Empresa Exemplo", prospect: "Fulana Souza", motivo: "Frota própria.", agendada: "2026-11-26T09:30:00-03:00", tasks: { at: 15 } });
    // the hunter by the option id saved on the member, even with a login that differs from the label
    expect(opts).toEqual({ bookedAt: new Date("2026-11-23T13:00:00Z"), origin: "PIPEDRIVE_WEBHOOK", cnId: "cn-sophia", hunterId: "joao" });
    expect(lastState()).toMatchObject({ state: "REGISTERED", atId: "at1" });
  });

  it("case 4: the same delivery twice → the second finds the AT and writes no booking", async () => {
    pd.acts = [AT_TASK];
    (gravarMarcacao as Mock).mockResolvedValue({ status: 201, corpo: { ok: true } });
    db.at.findUnique.mockResolvedValueOnce(null).mockResolvedValueOnce({ id: "at1" }) // first delivery: register
      .mockResolvedValue({ id: "at1", status: "SCHEDULED", scheduledCurrent: new Date("2026-11-26T12:30:00Z"), pipedriveStageId: 108, pipedriveActivities: [{ kind: "at", activityId: 15 }], events: [] });
    db.at.findUniqueOrThrow.mockResolvedValue({ status: "SCHEDULED", scheduledCurrent: new Date("2026-11-26T12:30:00Z"), pipedriveStageId: 108, pipedriveActivities: [{ kind: "at", activityId: 15 }], events: [] });
    await processDeal(9001, "PIPEDRIVE_WEBHOOK", undefined, NOW);
    expect(await processDeal(9001, "PIPEDRIVE_WEBHOOK", undefined, NOW)).toMatchObject({ state: "REGISTERED", written: [] });
    expect(gravarMarcacao).toHaveBeenCalledTimes(1);
    expect(db.atEvent.createMany).not.toHaveBeenCalled();
  });

  it("an inbound NTec card or another unit's card → skipped, no row, no booking", async () => {
    pd.deal = { ...DEAL, custom_fields: { ...DEAL.custom_fields, [CANAL]: 27 } };
    expect(await processDeal(9001, "PIPEDRIVE_WEBHOOK", undefined, NOW)).toMatchObject({ state: "SKIPPED" });
    expect(db.pipedriveAtSync.upsert).not.toHaveBeenCalled();
    expect(gravarMarcacao).not.toHaveBeenCalled();
  });

  it("a Pipedrive error → ERROR row with the reason, never thrown", async () => {
    fetchMock.mockResolvedValue(new Response("x", { status: 429 }));
    expect(await processDeal(9001, "PIPEDRIVE_SYNC", undefined, NOW)).toMatchObject({ state: "ERROR", reason: expect.stringContaining("429") });
    expect(lastState()).toMatchObject({ state: "ERROR" });
  });
});

describe("reschedules of a registered AT", () => {
  const OLD = new Date("2026-11-26T12:30:00Z"); // 26/11 09:30 in Brasília
  const NEW = new Date("2026-11-30T13:00:00Z"); // 30/11 10:00
  const booked = { type: "BOOKED", pipedriveRef: null, occurredAt: new Date("2026-11-23T13:00:00Z"), createdAt: new Date("2026-11-23T13:05:00Z") };
  const state = (scheduledCurrent: Date, acts = [{ kind: "at", activityId: 15 }]) => ({ id: "at1", status: "SCHEDULED", scheduledCurrent, pipedriveStageId: 108, pipedriveActivities: acts, events: [booked], origin: "PIPEDRIVE_WEBHOOK", fichaRaw: "x" });
  const moved = { ...AT_TASK, subject: "AT - 10h @joao.silva", due_date: "2026-11-30", type: "reuniao_remarcada", update_time: "2026-11-24T15:04:00Z" };
  const remarcacao = { id: 2, content: "Ficha de Remarcação - Empresa Exemplo<br>Nova data: seg 30/11 10h<br>Motivo: conflito de agenda da prospect", add_time: "2026-11-24T15:05:00Z", active_flag: true };

  it("case 5: waits for the Ficha de Remarcação, then logs it once with its Motivo; a second delivery writes nothing", async () => {
    pd.acts = [moved];
    let current = state(OLD);
    db.at.findUnique.mockImplementation(async () => current);
    db.at.findUniqueOrThrow.mockImplementation(async () => current);

    // the task moved, the note isn't there yet
    expect(await processDeal(9001, "PIPEDRIVE_WEBHOOK", undefined, new Date("2026-11-24T15:04:30Z"))).toMatchObject({ reason: "remarcação aguardando a Ficha de Remarcação", written: [] });
    expect(db.atEvent.createMany).not.toHaveBeenCalled();

    // the note event
    pd.notes = [FICHA, remarcacao];
    expect(await processDeal(9001, "PIPEDRIVE_WEBHOOK", undefined, new Date("2026-11-24T15:05:10Z"))).toMatchObject({ written: ["RESCHEDULED"] });
    const ev = (db.atEvent.createMany as Mock).mock.calls[0][0].data[0];
    expect(ev).toMatchObject({ type: "RESCHEDULED", previousScheduledFor: OLD, newScheduledFor: NEW, reason: "conflito de agenda da prospect", origin: "PIPEDRIVE_WEBHOOK" });

    // the summary now holds the new time: a retry (or the cron, or the skill) writes nothing
    current = { ...state(NEW), events: [booked, { type: "RESCHEDULED", pipedriveRef: ev.pipedriveRef, occurredAt: ev.occurredAt, createdAt: new Date("2026-11-24T15:05:10Z") }] };
    expect(await processDeal(9001, "PIPEDRIVE_SYNC", undefined, new Date("2026-11-24T15:06:00Z"))).toMatchObject({ written: [] });
    expect(db.atEvent.createMany).toHaveBeenCalledTimes(1);
  });

  it("after ten minutes without the note → logged with the generic reason", async () => {
    pd.acts = [moved];
    db.at.findUnique.mockResolvedValue(state(OLD));
    db.at.findUniqueOrThrow.mockResolvedValue(state(OLD));
    await processDeal(9001, "PIPEDRIVE_SYNC", undefined, new Date("2026-11-24T15:20:00Z"));
    expect((db.atEvent.createMany as Mock).mock.calls[0][0].data[0]).toMatchObject({ type: "RESCHEDULED", reason: "Remarcada no Pipedrive" });
  });

  it("case 6: the old AT task was done and a new one created → the AT points to the new task", async () => {
    pd.acts = [{ ...AT_TASK, done: true }, { ...moved, id: 21, add_time: "2026-11-24T15:04:00Z" }, { id: 22, subject: "LinkedIn - TP4 sala 9h57", type: "mensagem", due_date: "2026-11-30", done: false, add_time: "2026-11-24T15:04:00Z" }];
    pd.notes = [FICHA, remarcacao];
    db.at.findUnique.mockResolvedValue(state(OLD, [{ kind: "at", activityId: 15 }, { kind: "tp4", activityId: 14 }]));
    db.at.findUniqueOrThrow.mockResolvedValue(state(OLD, [{ kind: "at", activityId: 15 }, { kind: "tp4", activityId: 14 }]));
    await processDeal(9001, "PIPEDRIVE_WEBHOOK", undefined, new Date("2026-11-24T15:06:00Z"));
    expect(db.atPipedriveActivity.create).toHaveBeenCalledWith({ data: { atId: "at1", kind: "at", activityId: 21 } });
    expect(db.atPipedriveActivity.create).toHaveBeenCalledWith({ data: { atId: "at1", kind: "tp4", activityId: 22 } });
    expect((db.atEvent.createMany as Mock).mock.calls[0][0].data[0]).toMatchObject({ type: "RESCHEDULED", newScheduledFor: NEW });
  });
});

describe("reconciliation (daily cron, Rodar agora)", () => {
  it("off without PIPEDRIVE_AT_AUTO_SINCE: no run, no API call", async () => {
    delete process.env.PIPEDRIVE_AT_AUTO_SINCE;
    expect(await reconcileAts("cron", NOW)).toMatchObject({ enabled: false, processed: 0 });
    expect(db.pipedriveSyncRun.create).not.toHaveBeenCalled();
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("pending cards + fresh outbound cards at the AT stage without an AT; inbound and cards with an AT are left out; the run is recorded", async () => {
    db.pipedriveSyncRun.create.mockResolvedValue({ id: BigInt(5) });
    db.pipedriveSyncRun.findFirst.mockResolvedValue({ startedAt: new Date("2026-11-22T09:00:00Z") });
    db.pipedriveAtSync.findMany.mockResolvedValue([{ dealId: 7000 }]);
    const inbound = { ...DEAL, id: 9002, custom_fields: { ...DEAL.custom_fields, [CANAL]: 27 } };
    const already = { ...DEAL, id: 9003 };
    db.at.findMany.mockResolvedValue([{ pipedriveDealId: 9003 }]);
    const list = fetchMock.getMockImplementation()!;
    fetchMock.mockImplementation(async (url: string) => (url.includes("/deals?") ? v2([DEAL, inbound, already]) : list(url)));
    pd.acts = [AT_TASK];
    (gravarMarcacao as Mock).mockResolvedValue({ status: 201, corpo: { ok: true } });

    const r = await reconcileAts("cron", NOW);
    expect(r).toMatchObject({ enabled: true, processed: 2, remaining: 0 });
    const listUrl = fetchMock.mock.calls.map((c) => c[0] as string).find((u) => u.includes("/deals?"))!;
    expect(listUrl).toContain("pipeline_id=6&stage_id=108&status=open&updated_since=2026-11-22T08%3A00%3A00Z");
    const processed = (gravarMarcacao as Mock).mock.calls.map((c) => c[0].card);
    expect(processed).toContain(9001);
    expect(processed).not.toContain(9002);
    expect(processed).not.toContain(9003);
    expect(db.pipedriveSyncRun.update).toHaveBeenCalledWith({ where: { id: BigInt(5) }, data: expect.objectContaining({ processed: 2, finishedAt: expect.any(Date) }) });
  });
});
