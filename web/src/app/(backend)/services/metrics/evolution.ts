import prisma from "@/backend/services/db";
import { getCurrentPeriod } from "@/backend/services/cycles";
import { loadCadenceContext, ymdOf } from "@/backend/services/queue/context";
import { addDays, dayStartUtc, todayYmd } from "@/lib/date-only";
import { ymdDate } from "@/lib/outbound/dates";
import { advanced, lateOpenAt, mean, rate, weekIndexOf } from "@/lib/outbound/metrics";
import { advanceCards, cycleHunters, lateTodayBy } from "./shared";
import { lateTouchesOf, lotCounts, repliesByDay, touchesByMemberDay } from "./queries";
import { lotView, sumLots } from "@/lib/outbound/lot";

// Evolução (A5b): the cycle's weeks that already started, team and per hunter, with the same
// definitions as the weekly panel (week = startsOn..endsOn; ATs Diagnósticas by bookedAt).

export async function getEvolution({ cycleId }: { cycleId?: string }, now = new Date()) {
  const ctx = await loadCadenceContext(now);
  const cycle = cycleId
    ? await prisma.cycle.findUnique({ where: { id: cycleId }, select: { id: true, code: true, name: true } })
    : (await getCurrentPeriod(null, ymdDate(ctx.today))).cycle;
  if (!cycle) return { today: ctx.today, cycle: null, weeks: [], lots: [], hunters: [] };

  const weekRows = await prisma.week.findMany({
    where: { cycleId: cycle.id, startsOn: { lte: ymdDate(ctx.today) } }, orderBy: { number: "asc" },
    select: { id: true, number: true, startsOn: true, endsOn: true, atTarget: true, companyTarget: true },
  });
  const weeks = weekRows.map((w) => ({ ...w, startsOn: ymdOf(w.startsOn), endsOn: ymdOf(w.endsOn) }));
  const hunters = await cycleHunters(cycle.id);
  if (!weeks.length) return { today: ctx.today, cycle: { id: cycle.id, code: cycle.code, name: cycle.name }, weeks: [], lots: [], hunters: [] };

  const first = weeks[0].startsOn, last = weeks.at(-1)!.endsOn;
  const ids = hunters.map((h) => h.id);
  const [ats, prospections, touches, lateTouches, replies, lateNow, lotRows] = await Promise.all([
    prisma.at.findMany({
      where: { type: "DIAGNOSTICO", bookedAt: { gte: dayStartUtc(first, ctx.timezone), lt: dayStartUtc(addDays(last, 1), ctx.timezone) }, OR: [{ cycleId: cycle.id }, { cycleId: null }] },
      select: { id: true, hunterId: true, bookedAt: true, approachId: true, pipedriveDealId: true, pipedriveStageId: true },
    }),
    // companies count in their lot week (chosen when registering); without a week, by the day
    prisma.companyProspection.groupBy({
      by: ["memberId", "weekId", "prospectedOn"],
      where: { memberId: { in: ids }, OR: [{ weekId: { in: weekRows.map((w) => w.id) } }, { weekId: null, prospectedOn: { gte: ymdDate(first), lte: ymdDate(last) } }] },
      _count: { _all: true },
    }),
    touchesByMemberDay(ids, first, last),
    lateTouchesOf(ids, first),
    repliesByDay(ids, first, last),
    lateTodayBy(ids, ctx),
    lotCounts(cycle.id),
  ]);
  const { cards, advanceStages } = await advanceCards(ats.flatMap((a) => (a.pipedriveDealId === null ? [] : [a.pipedriveDealId])));

  const n = weeks.length;
  const zeros = () => Array<number>(n).fill(0);
  const team = { ats: zeros(), withApproach: zeros(), advanced: zeros(), companies: zeros(), sent: zeros(), late: zeros(), replies: zeros(), positive: zeros() };
  const mine = new Map(ids.map((id) => [id, { ats: zeros(), companies: zeros(), sent: zeros(), late: zeros() }]));
  const at = (ymd: string) => weekIndexOf(weeks, ymd);

  for (const a of ats) {
    const i = at(todayYmd(ctx.timezone, a.bookedAt));
    if (i < 0) continue;
    team.ats[i]++;
    if (a.approachId) team.withApproach[i]++;
    if (advanced(a, cards, advanceStages)) team.advanced[i]++;
    const m = a.hunterId ? mine.get(a.hunterId) : undefined;
    if (m) m.ats[i]++;
  }
  const prospectors = new Set(hunters.filter((h) => h.prospects).map((h) => h.id));
  const weekIndex = new Map(weeks.map((w, i) => [w.id, i]));
  for (const p of prospections) {
    const i = p.weekId ? weekIndex.get(p.weekId) ?? -1 : at(ymdOf(p.prospectedOn));
    if (i < 0) continue;
    if (prospectors.has(p.memberId)) team.companies[i] += p._count._all; // the mean is over who has the target
    mine.get(p.memberId)!.companies[i] += p._count._all;
  }
  for (const t of touches) {
    const i = at(t.sentOn);
    if (i < 0) continue;
    team.sent[i] += t.sent; team.late[i] += t.late;
    const m = mine.get(t.memberId);
    if (m) { m.sent[i] += t.sent; m.late[i] += t.late; }
  }
  for (const r of replies) {
    const i = at(r.respondedOn);
    if (i < 0) continue;
    team.replies[i] += r.replies; team.positive[i] += r.positive;
  }
  const lateNowTotal = [...lateNow.values()].reduce((s, v) => s + v, 0);

  const series = weeks.map((w, i) => {
    const partial = ctx.today <= w.endsOn;
    return {
      weekId: w.id, number: w.number, startsOn: w.startsOn, endsOn: w.endsOn, partial,
      ats: team.ats[i], atTarget: w.atTarget, targetMet: w.atTarget === null ? null : team.ats[i] >= w.atTarget,
      companiesPerHunter: mean(team.companies[i], prospectors.size), companyTarget: w.companyTarget,
      touches: team.sent[i], onTime: rate(team.sent[i] - team.late[i], team.sent[i]),
      lateOpen: lateOpenAt(w.endsOn, lateTouches) + (partial ? lateNowTotal : 0),
      replyRate: rate(team.replies[i], team.sent[i]),
      // ATs of the week that came from an approach over positive replies registered in the week
      positiveToAt: rate(team.withApproach[i], team.positive[i]),
      advanced: team.advanced[i],
    };
  });
  // Por lote (user decision 2026-12-08): companies prospected in each week and what their contacts
  // (imported, as a rule, the week after) gave, whenever it came
  const lots = weeks.map((w) => {
    const rows = lotRows.filter((r) => r.weekId === w.id && mine.has(r.memberId)); // this cycle's hunters
    return {
      weekId: w.id, number: w.number,
      ...lotView(sumLots(rows)),
      hunters: hunters.flatMap((h) => {
        const own = rows.filter((r) => r.memberId === h.id);
        return own.length ? [{ memberId: h.id, name: h.displayName, ...lotView(sumLots(own)) }] : [];
      }),
    };
  });
  const closed = series.filter((s) => !s.partial);
  const best = [...series].sort((a, b) => b.ats - a.ats || a.number - b.number)[0];
  const total = team.ats.reduce((s, v) => s + v, 0);
  return {
    today: ctx.today, cycle: { id: cycle.id, code: cycle.code, name: cycle.name },
    summary: {
      ats: total, perWeek: mean(total, n), best: best.ats ? { number: best.number, ats: best.ats } : null,
      targetMet: closed.filter((s) => s.targetMet).length, closedWithTarget: closed.filter((s) => s.targetMet !== null).length,
    },
    weeks: series,
    lots,
    hunters: hunters.map((h) => {
      const m = mine.get(h.id)!;
      return { memberId: h.id, name: h.displayName, login: h.login, prospects: h.prospects, ats: m.ats, companies: m.companies, onTime: m.sent.map((s, i) => rate(s - m.late[i], s).pct) };
    }),
  };
}
