import prisma from "@/backend/services/db";
import { getCurrentPeriod } from "@/backend/services/cycles";
import { loadCadenceContext, ymdOf } from "@/backend/services/queue/context";
import { addDays, ddmm } from "@/lib/date-only";
import { ymdDate } from "@/lib/outbound/dates";
import { cycleStandings, hunterScoreConfig, type HunterScoreConfig } from "@/lib/outbound/hunter-score";
import { conflict, notFound } from "@/utils/api/server/apiError";
import { getHunterScoreConfig, getHunterWeek, mondayOf } from "./hunter-week";
import { cycleHunters } from "./shared";

// Competição (A5c, user decision 2026-12-05): the competition is weekly (the Hunter da Semana
// ranking of each Monday → Sunday week of the cycle, only the cycle's hunters); the cycle ranking
// is the sum of each hunter's weekly Notas.
// A5e (user decision 2026-12-06): the LO closes a week after its Sunday; from then on the week shows
// the frozen ranking (week_score), with the weights of that moment. Open weeks keep recalculating.

type Week = { id: string; number: number; startsOn: Date };
export type WeekRankRow = {
  position: number; memberId: string; name: string; login: string | null;
  M: number; C: number; R: number; A: number; P: number; noShows: number;
  points: number; rawRate: number | null; smoothedRate: number; f: number; score: number;
};
export type CompetitionWeek = {
  weekId: string; number: number; monday: string; sunday: string; partial: boolean; pending: number;
  winner: WeekRankRow | null; ranking: WeekRankRow[];
  /** frozen by the LO (A5e): when, by whom and with which weights */
  closed: { at: string; by: string | null; config: HunterScoreConfig } | null;
  /** past its Sunday and still open */
  closable: boolean;
};
export type FrozenWeek = { closedAt: Date; closedBy: string | null; pending: number; config: HunterScoreConfig; ranking: WeekRankRow[] };

const span = (w: Pick<Week, "startsOn">) => { const monday = mondayOf(ymdOf(w.startsOn)); return { monday, sunday: addDays(monday, 6) }; };

/** Live ranking of one cycle week: the Hunter da Semana ranking, only the cycle's hunters, positions renumbered. */
async function liveWeek(w: Week, members: Set<string>, now: Date) {
  const hw = await getHunterWeek(span(w).monday, now);
  const ranking: WeekRankRow[] = hw.ranking.filter((r) => members.has(r.memberId)).map((r, i) => ({
    position: i + 1, memberId: r.memberId, name: r.name, login: r.login, M: r.M, C: r.C, R: r.R, A: r.A, P: r.P, noShows: r.noShows,
    points: r.points, rawRate: r.rawRate, smoothedRate: r.smoothedRate, f: r.f, score: r.score,
  }));
  return { config: hw.config, pending: hw.pending, ranking };
}

/** The closed weeks among these, with their frozen rankings. */
export async function frozenWeeks(weekIds: string[]): Promise<Map<string, FrozenWeek>> {
  if (!weekIds.length) return new Map();
  const rows = await prisma.weekScore.findMany({
    where: { weekId: { in: weekIds } },
    select: {
      weekId: true, closedAt: true, pending: true, config: true, closedBy: { select: { displayName: true } },
      rows: { orderBy: { position: "asc" }, select: { position: true, memberId: true, m: true, c: true, r: true, a: true, p: true, noShows: true, points: true, rawRate: true, smoothedRate: true, f: true, nota: true, member: { select: { displayName: true, login: true } } } },
    },
  });
  return new Map(rows.map((s) => [s.weekId, {
    closedAt: s.closedAt, closedBy: s.closedBy?.displayName ?? null, pending: s.pending, config: hunterScoreConfig(s.config),
    ranking: s.rows.map((r) => ({
      position: r.position, memberId: r.memberId, name: r.member.displayName, login: r.member.login,
      M: r.m, C: r.c, R: r.r, A: r.a, P: r.p, noShows: r.noShows, points: r.points, rawRate: r.rawRate, smoothedRate: r.smoothedRate, f: r.f, score: r.nota,
    })),
  }]));
}

export async function getCompetition({ cycleId }: { cycleId?: string }, now = new Date()) {
  const ctx = await loadCadenceContext(now);
  const cycle = cycleId
    ? await prisma.cycle.findUnique({ where: { id: cycleId }, select: { id: true, code: true, name: true, kind: true } })
    : (await getCurrentPeriod(null, ymdDate(ctx.today))).cycle;
  if (!cycle) return { today: ctx.today, cycle: null, config: await getHunterScoreConfig(), weeks: [], ranking: [] };

  const [weekRows, hunters] = await Promise.all([
    prisma.week.findMany({ where: { cycleId: cycle.id, startsOn: { lte: ymdDate(ctx.today) } }, orderBy: { number: "asc" }, select: { id: true, number: true, startsOn: true } }),
    cycleHunters(cycle.id),
  ]);
  const members = new Map(hunters.map((h) => [h.id, h]));
  const frozen = await frozenWeeks(weekRows.map((w) => w.id));

  const config = await getHunterScoreConfig(); // the weights in use now (open weeks)
  const ids = new Set(members.keys());
  // the open weeks in parallel (each reads the AT log and the card history); order kept
  const data = await Promise.all(weekRows.map((w) => frozen.get(w.id) ?? liveWeek(w, ids, now)));
  const weeks: CompetitionWeek[] = weekRows.map((w, i) => {
    const f = frozen.get(w.id);
    const { monday, sunday } = span(w);
    return {
      weekId: w.id, number: w.number, monday, sunday, partial: ctx.today <= sunday, pending: data[i].pending,
      winner: data[i].ranking[0] ?? null, ranking: data[i].ranking,
      closed: f ? { at: f.closedAt.toISOString(), by: f.closedBy, config: f.config } : null,
      closable: !f && ctx.today > sunday,
    };
  });

  const ranking = cycleStandings(weeks.map((w) => w.ranking)).map((s) => ({
    ...s, name: members.get(s.memberId)?.displayName ?? weeks.flatMap((w) => w.ranking).find((r) => r.memberId === s.memberId)?.name ?? "?",
    login: members.get(s.memberId)?.login ?? null,
  }));
  return { today: ctx.today, cycle: { id: cycle.id, code: cycle.code, name: cycle.name, kind: cycle.kind }, config, weeks, ranking };
}

const weekOf = async (weekId: string) => {
  const w = await prisma.week.findUnique({ where: { id: weekId }, select: { id: true, number: true, startsOn: true, cycleId: true, cycle: { select: { status: true } }, score: { select: { weekId: true } } } });
  if (!w) throw notFound("Semana");
  return w;
};

/**
 * LO: freezes the week's ranking (after its Sunday). Logged in audit_log. A closed week is past, so
 * the weeks service already locks its dates and refuses deleting it: the freeze keeps its dates.
 */
export async function closeCompetitionWeek(weekId: string, actorId: string | null, now = new Date()) {
  const w = await weekOf(weekId);
  if (w.score) throw conflict("Esta semana já está fechada");
  const ctx = await loadCadenceContext(now);
  const { sunday } = span(w);
  if (ctx.today <= sunday) throw conflict(`A semana só pode ser fechada depois do domingo, ${ddmm(sunday)}`);
  const hunters = await cycleHunters(w.cycleId);
  const live = await liveWeek(w, new Set(hunters.map((h) => h.id)), now);
  await prisma.$transaction([
    prisma.weekScore.create({
      data: {
        weekId, config: live.config, pending: live.pending, closedById: actorId,
        rows: { create: live.ranking.map((r) => ({ memberId: r.memberId, position: r.position, m: r.M, c: r.C, r: r.R, a: r.A, p: r.P, noShows: r.noShows, points: r.points, rawRate: r.rawRate, smoothedRate: r.smoothedRate, f: r.f, nota: r.score })) },
      },
    }),
    prisma.auditLog.create({ data: { actorId, action: "competition.week.close", entity: "week", entityId: weekId, data: { number: w.number, winner: live.ranking[0]?.memberId ?? null, pending: live.pending } } }),
  ]);
  return { weekId, number: w.number, winner: live.ranking[0] ?? null, ranking: live.ranking, pending: live.pending };
}

/** LO: deletes the frozen ranking; the week recalculates again. Not in a closed cycle. Logged in audit_log. */
export async function reopenCompetitionWeek(weekId: string, actorId: string | null) {
  const w = await weekOf(weekId);
  if (!w.score) throw conflict("Esta semana não está fechada");
  if (w.cycle.status === "CLOSED") throw conflict("Ciclo encerrado: a semana não pode ser reaberta");
  const winner = await prisma.weekScoreRow.findFirst({ where: { weekId, position: 1 }, select: { memberId: true, nota: true } });
  await prisma.$transaction([
    prisma.weekScore.delete({ where: { weekId } }),
    prisma.auditLog.create({ data: { actorId, action: "competition.week.reopen", entity: "week", entityId: weekId, data: { number: w.number, frozenWinner: winner } } }),
  ]);
  return { weekId, number: w.number, reopened: true };
}
