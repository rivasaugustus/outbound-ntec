import { describe, it, vi, beforeEach, expect, Mock } from "vitest";

vi.mock("@/backend/services/db", () => {
  const m = () => ({ findUnique: vi.fn(), findFirst: vi.fn(), findMany: vi.fn().mockResolvedValue([]), count: vi.fn().mockResolvedValue(0), create: vi.fn(), delete: vi.fn() });
  const names = ["cadenceStep", "holiday", "orgConfig", "cycle", "week", "cycleMember", "approach", "weekScore", "weekScoreRow", "auditLog"];
  const db: Record<string, unknown> = Object.fromEntries(names.map((n) => [n, m()]));
  db.$transaction = vi.fn(async (ops: unknown[]) => Promise.all(ops));
  return { default: db };
});
vi.mock("@/backend/services/cycles", () => ({ getCurrentPeriod: vi.fn() }));
vi.mock("@/backend/services/metrics/hunter-week", () => ({
  getHunterWeek: vi.fn(), getHunterScoreConfig: vi.fn().mockResolvedValue({ wM: 1 }), updateHunterScoreConfig: vi.fn(),
  mondayOf: (ymd: string) => ymd, // the test weeks already start on Monday
}));

import prisma from "@/backend/services/db";
import * as cycles from "@/backend/services/cycles";
import * as hw from "@/backend/services/metrics/hunter-week";
import { closeCompetitionWeek, getCompetition, reopenCompetitionWeek } from "@/backend/services/metrics/competition";
import { contactsCsv, rankingCsv } from "@/backend/services/exports";

const db = prisma as unknown as Record<string, Record<string, Mock>>;
const NOW = new Date("2026-12-16T15:00:00Z"); // Wednesday of S02
const d = (ymd: string) => new Date(`${ymd}T00:00:00.000Z`);
const CYCLE = { id: "c1", code: "26.2", name: "Ciclo 26.2", kind: "REGULAR" };
const row = (memberId: string, position: number, score: number) => ({ memberId, name: memberId, login: null, position, score, points: score, f: 1, noShows: 0, M: 1, C: 0, R: 0, A: 0, P: 0, rawRate: null, smoothedRate: 0.82 });

beforeEach(() => {
  vi.clearAllMocks();
  db.orgConfig.findUnique.mockResolvedValue({ timezone: "America/Sao_Paulo" });
  db.cadenceStep.findMany.mockResolvedValue([]);
  db.weekScore.findMany.mockResolvedValue([]);
  db.cycleMember.findMany.mockResolvedValue([
    { roles: ["HUNTER"], cycle: { kind: "REGULAR" }, member: { id: "ana", displayName: "Ana Ribeiro", login: "ana" } },
    { roles: ["HUNTER"], cycle: { kind: "REGULAR" }, member: { id: "bia", displayName: "Bia Souza", login: "bia" } },
  ]);
});

describe("getCompetition", () => {
  it("no cycle: empty", async () => {
    (cycles.getCurrentPeriod as Mock).mockResolvedValue({ cycle: null, week: null });
    expect(await getCompetition({}, NOW)).toMatchObject({ cycle: null, weeks: [], ranking: [] });
  });

  it("each started week's ranking (only the cycle's hunters, re-numbered) and the cycle sum", async () => {
    (cycles.getCurrentPeriod as Mock).mockResolvedValue({ cycle: CYCLE, week: null });
    db.week.findMany.mockResolvedValue([{ id: "w1", number: 1, startsOn: d("2026-12-07"), endsOn: d("2026-12-11") }, { id: "w2", number: 2, startsOn: d("2026-12-14"), endsOn: d("2026-12-18") }]);
    (hw.getHunterWeek as Mock)
      .mockResolvedValueOnce({ week: { monday: "2026-12-07", sunday: "2026-12-13" }, config: { wM: 1 }, pending: 0, ranking: [row("out", 1, 30), row("ana", 2, 16.1), row("bia", 3, 9.6)] })
      .mockResolvedValueOnce({ week: { monday: "2026-12-14", sunday: "2026-12-20" }, config: { wM: 1 }, pending: 2, ranking: [row("bia", 1, 25.9)] });
    const c = await getCompetition({}, NOW);
    expect(db.week.findMany.mock.calls[0][0].where).toEqual({ cycleId: "c1", startsOn: { lte: d("2026-12-16") } });
    expect((hw.getHunterWeek as Mock).mock.calls.map((x) => x[0])).toEqual(["2026-12-07", "2026-12-14"]);
    expect(c.weeks.map((w) => [w.number, w.partial, w.winner?.memberId, w.ranking.map((r) => `${r.position}:${r.memberId}`)])).toEqual([
      [1, false, "ana", ["1:ana", "2:bia"]], // a hunter of another cycle (overlapping hackathon) leaves the week
      [2, true, "bia", ["1:bia"]],
    ]);
    expect(c.ranking.map((r) => [r.position, r.name, +r.score.toFixed(1), r.weeks, r.weeksWon])).toEqual([[1, "Bia Souza", 35.5, 2, 1], [2, "Ana Ribeiro", 16.1, 1, 1]]);
  });

  it("a week the LO closed shows the frozen ranking (not recalculated); open weeks stay live", async () => {
    (cycles.getCurrentPeriod as Mock).mockResolvedValue({ cycle: CYCLE, week: null });
    db.week.findMany.mockResolvedValue([{ id: "w1", number: 1, startsOn: d("2026-12-07") }, { id: "w2", number: 2, startsOn: d("2026-12-14") }]);
    db.weekScore.findMany.mockResolvedValue([{
      weekId: "w1", closedAt: new Date("2026-12-15T13:00:00Z"), pending: 1, config: { wM: 2 }, closedBy: { displayName: "Lia (LO)" },
      rows: [{ position: 1, memberId: "ana", m: 3, c: 2, r: 2, a: 1, p: 0, noShows: 0, points: 8.3, rawRate: 1, smoothedRate: 0.88, f: 1.073, nota: 8.9, member: { displayName: "Ana Ribeiro", login: "ana" } }],
    }]);
    (hw.getHunterWeek as Mock).mockResolvedValueOnce({ week: { monday: "2026-12-14", sunday: "2026-12-20" }, config: { wM: 1 }, pending: 0, ranking: [row("bia", 1, 4)] });
    const c = await getCompetition({}, NOW);
    expect((hw.getHunterWeek as Mock).mock.calls.map((x) => x[0])).toEqual(["2026-12-14"]); // only the open week
    expect(c.weeks[0]).toMatchObject({ pending: 1, winner: { memberId: "ana", name: "Ana Ribeiro", score: 8.9, M: 3 }, closed: { by: "Lia (LO)", config: { wM: 2 } }, closable: false });
    expect(c.weeks[1]).toMatchObject({ closed: null, closable: false, winner: { memberId: "bia" } }); // still running
    expect(c.ranking.map((r) => [r.memberId, +r.score.toFixed(1)])).toEqual([["ana", 8.9], ["bia", 4]]);
  });

  it("closing: only after Sunday, once; stores the ranking with the weights and logs it; reopen deletes it", async () => {
    const w1 = { id: "w1", number: 1, startsOn: d("2026-12-07"), cycleId: "c1", cycle: { status: "ACTIVE" }, score: null };
    db.week.findUnique.mockResolvedValue({ ...w1, id: "w2", number: 2, startsOn: d("2026-12-14") });
    await expect(closeCompetitionWeek("w2", "lo", NOW)).rejects.toMatchObject({ status: 409, message: "A semana só pode ser fechada depois do domingo, 20/12" });
    db.week.findUnique.mockResolvedValue({ ...w1, score: { weekId: "w1" } });
    await expect(closeCompetitionWeek("w1", "lo", NOW)).rejects.toMatchObject({ status: 409 });
    db.week.findUnique.mockResolvedValue(w1);
    (hw.getHunterWeek as Mock).mockResolvedValueOnce({ week: {}, config: { wM: 1 }, pending: 1, ranking: [row("out", 1, 30), row("ana", 2, 16.1)] });
    const r = await closeCompetitionWeek("w1", "lo", NOW);
    expect(r.winner).toMatchObject({ memberId: "ana", position: 1 });
    const data = db.weekScore.create.mock.calls[0][0].data;
    expect(data).toMatchObject({ weekId: "w1", config: { wM: 1 }, pending: 1, closedById: "lo" });
    expect(data.rows.create).toEqual([{ memberId: "ana", position: 1, m: 1, c: 0, r: 0, a: 0, p: 0, noShows: 0, points: 16.1, rawRate: null, smoothedRate: 0.82, f: 1, nota: 16.1 }]);
    expect(db.auditLog.create.mock.calls[0][0].data).toMatchObject({ actorId: "lo", action: "competition.week.close", entityId: "w1" });

    db.week.findUnique.mockResolvedValue({ ...w1, score: { weekId: "w1" } });
    db.weekScoreRow.findFirst.mockResolvedValue({ memberId: "ana", nota: 16.1 });
    expect(await reopenCompetitionWeek("w1", "lo")).toEqual({ weekId: "w1", number: 1, reopened: true });
    expect(db.weekScore.delete).toHaveBeenCalledWith({ where: { weekId: "w1" } });
    expect(db.auditLog.create.mock.calls[1][0].data).toMatchObject({ action: "competition.week.reopen" });
    db.week.findUnique.mockResolvedValue({ ...w1, cycle: { status: "CLOSED" }, score: { weekId: "w1" } });
    await expect(reopenCompetitionWeek("w1", "lo")).rejects.toMatchObject({ status: 409 });
    db.week.findUnique.mockResolvedValue(w1);
    await expect(reopenCompetitionWeek("w1", "lo")).rejects.toMatchObject({ status: 409, message: "Esta semana não está fechada" });
  });

  it("ranking CSV: cycle sum and per week", async () => {
    (cycles.getCurrentPeriod as Mock).mockResolvedValue({ cycle: CYCLE, week: null });
    db.week.findMany.mockResolvedValue([{ id: "w1", number: 1, startsOn: d("2026-12-07"), endsOn: d("2026-12-11") }]);
    (hw.getHunterWeek as Mock).mockResolvedValue({ week: { monday: "2026-12-07", sunday: "2026-12-13" }, config: {}, pending: 0, ranking: [row("ana", 1, 16.1)] });
    expect((await rankingCsv("ciclo")).split("\r\n")[1]).toBe('"26.2","1","Ana Ribeiro","16,10","16,10","1","0","0","0","0","0","1","1"');
    expect((await rankingCsv("semanas")).split("\r\n")[1]).toContain('"S01","07/12/2026","13/12/2026","1","ana","16,10"');
  });
});

describe("contactsCsv", () => {
  it("reads every approach in pages and writes one row each", async () => {
    db.cadenceStep.findMany.mockResolvedValue([{ step: 1, label: "LinkedIn 1" }]);
    const ap = (name: string) => ({
      status: "IN_CADENCE", currentRound: 1, connectedOn: null, cadenceStartOn: d("2026-12-07"), importedAt: new Date("2026-12-07T12:00:00Z"), closedAt: null, closeReason: null,
      cycle: { code: "26.2" }, member: { displayName: "Ana Ribeiro" },
      contact: { name, jobTitle: "CEO", headline: "", phone: null, linkedinUrl: null, persona: null, personaSuggested: { label: "Decisor" }, company: { name: "Perplan", sector: { name: "Construção" }, subsector: null } },
      touches: [{ round: 1, step: 1, sentOn: d("2026-12-07"), skipped: false, isLate: false }], responses: [], ats: [],
    });
    db.approach.findMany.mockResolvedValueOnce([ap("Lucas"), ap("Rita")]);
    const csv = await contactsCsv();
    expect(db.approach.findMany.mock.calls[0][0]).toMatchObject({ skip: 0, take: 2000 });
    const lines = csv.trim().split("\r\n");
    expect(lines).toHaveLength(3);
    expect(lines[1]).toContain('"Lucas","CEO","","Perplan","Construção","","Decisor"');
    expect(lines[1]).toContain('"Em cadência","1","","07/12/2026","07/12/2026"');
  });
});
