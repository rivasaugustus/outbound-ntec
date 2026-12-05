import prisma from "@/backend/services/db";
import { getCurrentPeriod } from "@/backend/services/cycles";
import { countReconciliation } from "@/backend/services/ats";
import { loadCadenceContext, ymdOf } from "@/backend/services/queue/context";
import { addDays, dayStartUtc } from "@/lib/date-only";
import { ymdDate } from "@/lib/outbound/dates";
import { businessDaysBetween, mean } from "@/lib/outbound/metrics";
import { cycleHunters, lateTodayBy } from "./shared";

// Início (A5b): the header numbers of the home screen for the caller. Everyone sees the team's
// ATs of the week; a member sees their own numbers; leadership also gets the team's attention
// list. The lists themselves come from their screens' endpoints (queue, ATs, reconciliation).

export type HomeActor = { memberId: string | null; leader: boolean; cycleId: string | null };

export async function getHome(actor: HomeActor, now = new Date()) {
  const ctx = await loadCadenceContext(now);
  const { cycle, week } = await getCurrentPeriod(actor.cycleId, ymdDate(ctx.today));
  if (!cycle || !week) return { today: ctx.today, week: null };

  const startsOn = ymdOf(week.startsOn), endsOn = ymdOf(week.endsOn);
  const booked = { gte: dayStartUtc(startsOn, ctx.timezone), lt: dayStartUtc(addDays(endsOn, 1), ctx.timezone) };
  const weekAts = { type: "DIAGNOSTICO" as const, bookedAt: booked, OR: [{ cycleId: cycle.id }, { cycleId: null }] };
  const range = { gte: week.startsOn, lte: week.endsOn };
  const left = ctx.today > endsOn ? 0 : businessDaysBetween(ctx.today < startsOn ? startsOn : ctx.today, endsOn, ctx.holidays);

  const [teamAts, mine] = await Promise.all([
    prisma.at.count({ where: weekAts }),
    actor.memberId ? memberNumbers(actor.memberId, week.id, weekAts, range, ctx) : null,
  ]);
  return {
    today: ctx.today,
    week: { id: week.id, number: week.number, startsOn, endsOn, atTarget: week.atTarget, companyTarget: week.companyTarget, businessDaysLeft: left },
    team: { ats: teamAts, missing: week.atTarget === null ? null : Math.max(0, week.atTarget - teamAts) },
    me: mine,
    leadership: actor.leader ? await leaderNumbers(cycle.id, weekAts, range, ctx, startsOn, endsOn, now) : null,
  };
}

async function memberNumbers(memberId: string, weekId: string, weekAts: object, range: object, ctx: Awaited<ReturnType<typeof loadCadenceContext>>) {
  const [ats, companies, allocation, late, resumptions] = await Promise.all([
    prisma.at.count({ where: { ...weekAts, hunterId: memberId } }),
    prisma.companyProspection.count({ where: { memberId, prospectedOn: range } }),
    prisma.allocation.findUnique({ where: { weekId_memberId: { weekId, memberId } }, select: { sector: { select: { name: true } }, subsector: { select: { name: true } } } }),
    lateTodayBy([memberId], ctx),
    prisma.resumption.count({ where: { resumedAt: null, resumeOn: { lte: ymdDate(ctx.today) }, approach: { memberId } } }),
  ]);
  return {
    ats, companies, lateToday: late.get(memberId) ?? 0, resumptionsDue: resumptions,
    sector: allocation ? allocation.subsector?.name ?? allocation.sector.name : null,
  };
}

async function leaderNumbers(cycleId: string, weekAts: object, range: object, ctx: Awaited<ReturnType<typeof loadCadenceContext>>, startsOn: string, endsOn: string, now: Date) {
  const hunters = await cycleHunters(cycleId);
  const ids = hunters.map((h) => h.id);
  const meetings = { type: "DIAGNOSTICO" as const, scheduledCurrent: { gte: dayStartUtc(startsOn, ctx.timezone), lt: dayStartUtc(addDays(endsOn, 1), ctx.timezone) } };
  const [companies, late, noCard, past, done, noShows, queue] = await Promise.all([
    prisma.companyProspection.count({ where: { memberId: { in: ids }, prospectedOn: range } }),
    lateTodayBy(ids, ctx),
    prisma.at.count({ where: { ...weekAts, pipedriveDealId: null } }),
    prisma.at.count({ where: { ...meetings, scheduledCurrent: { ...meetings.scheduledCurrent, lt: now < meetings.scheduledCurrent.lt ? now : meetings.scheduledCurrent.lt } } }),
    prisma.at.count({ where: { ...meetings, status: "DONE" } }),
    prisma.at.count({ where: { ...meetings, status: "NO_SHOW" } }),
    countReconciliation(),
  ]);
  return {
    hunters: hunters.length,
    companies, companiesPerHunter: mean(companies, hunters.length),
    lateTouches: [...late.values()].reduce((s, v) => s + v, 0),
    atsWithoutCard: noCard,
    // meetings of the week (by meeting date): how many already happened, of those that already passed
    meetings: { past, done, noShows },
    reconciliation: queue.total,
  };
}
