import prisma from "@/backend/services/db";
import { getCurrentPeriod } from "@/backend/services/cycles";
import { loadCadenceContext, ymdOf } from "@/backend/services/queue/context";
import { ymdDate } from "@/lib/outbound/dates";
import { cycleStandings } from "@/lib/outbound/hunter-score";
import { getHunterScoreConfig, getHunterWeek, mondayOf } from "./hunter-week";
import { cycleHunters } from "./shared";

// Competição (A5c, user decision 2026-12-05): the competition is weekly (the Hunter da Semana
// ranking of each Monday → Sunday week of the cycle, only the cycle's hunters); the cycle ranking
// is the sum of each hunter's weekly Notas.

export async function getCompetition({ cycleId }: { cycleId?: string }, now = new Date()) {
  const ctx = await loadCadenceContext(now);
  const cycle = cycleId
    ? await prisma.cycle.findUnique({ where: { id: cycleId }, select: { id: true, code: true, name: true, kind: true } })
    : (await getCurrentPeriod(null, ymdDate(ctx.today))).cycle;
  if (!cycle) return { today: ctx.today, cycle: null, config: await getHunterScoreConfig(), weeks: [], ranking: [] };

  const [weekRows, hunters] = await Promise.all([
    prisma.week.findMany({ where: { cycleId: cycle.id, startsOn: { lte: ymdDate(ctx.today) } }, orderBy: { number: "asc" }, select: { id: true, number: true, startsOn: true, endsOn: true } }),
    cycleHunters(cycle.id),
  ]);
  const members = new Map(hunters.map((h) => [h.id, h]));

  const weeks = [];
  let config = await getHunterScoreConfig();
  for (const w of weekRows) { // one week at a time: each reads the AT log and the card history
    const hw = await getHunterWeek(mondayOf(ymdOf(w.startsOn)), now);
    config = hw.config;
    const ranking = hw.ranking.filter((r) => members.has(r.memberId)).map((r, i) => ({ ...r, position: i + 1 }));
    weeks.push({
      weekId: w.id, number: w.number, monday: hw.week.monday, sunday: hw.week.sunday,
      partial: ctx.today <= hw.week.sunday, pending: hw.pending, winner: ranking[0] ?? null, ranking,
    });
  }

  const ranking = cycleStandings(weeks.map((w) => w.ranking)).map((s) => ({
    ...s, name: members.get(s.memberId)?.displayName ?? "?", login: members.get(s.memberId)?.login ?? null,
  }));
  return { today: ctx.today, cycle: { id: cycle.id, code: cycle.code, name: cycle.name, kind: cycle.kind }, config, weeks, ranking };
}
