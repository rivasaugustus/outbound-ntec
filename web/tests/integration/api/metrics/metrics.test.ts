import { describe, it, vi, beforeEach, expect, Mock } from "vitest";
import * as metrics from "@/backend/services/metrics";
import { as, ctx, ID, loggedOut, req } from "../../mocks/access";

vi.mock("@/backend/services/metrics", () => ({ getWeekPanel: vi.fn(), getHunterWeek: vi.fn(), getHunterScoreConfig: vi.fn(), updateHunterScoreConfig: vi.fn(), getEvolution: vi.fn(), getHome: vi.fn(), getCompetition: vi.fn(), closeCompetitionWeek: vi.fn(), reopenCompetitionWeek: vi.fn() }));

import * as weekRoute from "@/backend/api/metrics/week/route";
import * as hunterWeekRoute from "@/backend/api/metrics/hunter-week/route";
import * as evolutionRoute from "@/backend/api/metrics/evolution/route";
import * as homeRoute from "@/backend/api/metrics/home/route";
import * as competitionRoute from "@/backend/api/metrics/competition/route";
import * as configRoute from "@/backend/api/metrics/hunter-week/config/route";
import * as closeRoute from "@/backend/api/metrics/competition/weeks/[weekId]/close/route";
import { DEFAULT_HUNTER_SCORE } from "@/lib/outbound/hunter-score";

beforeEach(() => vi.clearAllMocks());

describe("GET /api/metrics/week", () => {
  it("401 logged out; 403 for prospectors; ok for leadership and admin", async () => {
    (metrics.getWeekPanel as Mock).mockResolvedValue({ today: "2026-12-09", week: null });
    loggedOut();
    expect((await weekRoute.GET(req("metrics/week"))).status).toBe(401);
    for (const role of ["HUNTER", "INGRESSANTE"] as const) {
      as([role]);
      expect((await weekRoute.GET(req("metrics/week"))).status).toBe(403);
    }
    expect(metrics.getWeekPanel).not.toHaveBeenCalled();
    for (const roles of [["CN"], ["LO"], ["GC"]] as const) {
      as([...roles]);
      expect((await weekRoute.GET(req("metrics/week"))).status).toBe(200);
    }
    as([], true);
    expect((await weekRoute.GET(req("metrics/week"))).status).toBe(200);
  });

  it("passes the header's week and cycle; rejects a bad id", async () => {
    as(["LO"]);
    (metrics.getWeekPanel as Mock).mockResolvedValue({ today: "2026-12-09", week: null });
    await weekRoute.GET(req(`metrics/week?weekId=${ID}&cycleId=${ID}`));
    expect(metrics.getWeekPanel).toHaveBeenCalledWith({ weekId: ID, cycleId: ID });
    expect((await weekRoute.GET(req("metrics/week?weekId=x"))).status).toBe(400);
  });
});

describe("Hunter da Semana", () => {
  it("ranking: leadership only; passes the date; rejects a bad one", async () => {
    (metrics.getHunterWeek as Mock).mockResolvedValue({ ranking: [] });
    as(["HUNTER"]);
    expect((await hunterWeekRoute.GET(req("metrics/hunter-week"))).status).toBe(403);
    as(["CN"]);
    expect((await hunterWeekRoute.GET(req("metrics/hunter-week?date=2026-12-09"))).status).toBe(200);
    expect(metrics.getHunterWeek).toHaveBeenCalledWith("2026-12-09");
    expect((await hunterWeekRoute.GET(req("metrics/hunter-week?date=09/12"))).status).toBe(400);
  });

  it("config: leadership reads, only LO saves a full valid set", async () => {
    (metrics.getHunterScoreConfig as Mock).mockResolvedValue(DEFAULT_HUNTER_SCORE);
    (metrics.updateHunterScoreConfig as Mock).mockImplementation(async (c) => c);
    as(["GC"]);
    expect((await configRoute.GET(req("x"))).status).toBe(200);
    expect((await configRoute.PUT(req("x", "PUT", DEFAULT_HUNTER_SCORE))).status).toBe(403);
    as(["LO"]);
    expect((await configRoute.PUT(req("x", "PUT", { ...DEFAULT_HUNTER_SCORE, capP: 2 }))).status).toBe(200);
    expect(metrics.updateHunterScoreConfig).toHaveBeenCalledWith({ ...DEFAULT_HUNTER_SCORE, capP: 2 });
    expect((await configRoute.PUT(req("x", "PUT", { ...DEFAULT_HUNTER_SCORE, tBar: 0 }))).status).toBe(400);
    expect((await configRoute.PUT(req("x", "PUT", { wM: 1 }))).status).toBe(400);
  });
});

describe("Evolução and Início", () => {
  it("evolution: leadership only; passes the cycle", async () => {
    (metrics.getEvolution as Mock).mockResolvedValue({ weeks: [] });
    as(["INGRESSANTE"]);
    expect((await evolutionRoute.GET(req("metrics/evolution"))).status).toBe(403);
    as(["LO"]);
    expect((await evolutionRoute.GET(req(`metrics/evolution?cycleId=${ID}`))).status).toBe(200);
    expect(metrics.getEvolution).toHaveBeenCalledWith({ cycleId: ID });
  });
  it("home: any logged-in role, with the caller's member, cycle and leadership", async () => {
    (metrics.getHome as Mock).mockResolvedValue({ week: null });
    loggedOut();
    expect((await homeRoute.GET(req("metrics/home"))).status).toBe(401);
    as(["HUNTER"]);
    expect((await homeRoute.GET(req("metrics/home"))).status).toBe(200);
    expect(metrics.getHome).toHaveBeenLastCalledWith({ memberId: "m", leader: false, cycleId: "c" });
    as(["CN"]);
    await homeRoute.GET(req("metrics/home"));
    expect(metrics.getHome).toHaveBeenLastCalledWith({ memberId: "m", leader: true, cycleId: "c" });
  });
});

describe("GET /api/metrics/competition", () => {
  it("leadership only (hunters don't see it); passes the cycle; rejects a bad id", async () => {
    (metrics.getCompetition as Mock).mockResolvedValue({ today: "2026-12-09", cycle: null, weeks: [], ranking: [] });
    loggedOut();
    expect((await competitionRoute.GET(req("metrics/competition"))).status).toBe(401);
    as(["HUNTER"]);
    expect((await competitionRoute.GET(req("metrics/competition"))).status).toBe(403);
    as(["CN"]);
    expect((await competitionRoute.GET(req(`metrics/competition?cycleId=${ID}`))).status).toBe(200);
    expect(metrics.getCompetition).toHaveBeenCalledWith({ cycleId: ID });
    expect((await competitionRoute.GET(req("metrics/competition?cycleId=x"))).status).toBe(400);
  });
});

describe("POST/DELETE /api/metrics/competition/weeks/[weekId]/close", () => {
  const path = `metrics/competition/weeks/${ID}/close`;
  it("LO only (and admin); passes the week and the actor; rejects a bad id", async () => {
    (metrics.closeCompetitionWeek as Mock).mockResolvedValue({ weekId: ID });
    (metrics.reopenCompetitionWeek as Mock).mockResolvedValue({ weekId: ID, reopened: true });
    loggedOut();
    expect((await closeRoute.POST(req(path, "POST"), ctx({ weekId: ID }))).status).toBe(401);
    for (const role of ["CN", "GC", "HUNTER"] as const) {
      as([role]);
      expect((await closeRoute.POST(req(path, "POST"), ctx({ weekId: ID }))).status).toBe(403);
      expect((await closeRoute.DELETE(req(path, "DELETE"), ctx({ weekId: ID }))).status).toBe(403);
    }
    expect(metrics.closeCompetitionWeek).not.toHaveBeenCalled();
    as(["LO"]);
    expect((await closeRoute.POST(req(path, "POST"), ctx({ weekId: ID }))).status).toBe(200);
    expect(metrics.closeCompetitionWeek).toHaveBeenCalledWith(ID, "m");
    expect((await closeRoute.DELETE(req(path, "DELETE"), ctx({ weekId: ID }))).status).toBe(200);
    expect(metrics.reopenCompetitionWeek).toHaveBeenCalledWith(ID, "m");
    expect((await closeRoute.POST(req("metrics/competition/weeks/x/close", "POST"), ctx({ weekId: "x" }))).status).toBe(400);
    as([], true);
    expect((await closeRoute.POST(req(path, "POST"), ctx({ weekId: ID }))).status).toBe(200);
  });
});
