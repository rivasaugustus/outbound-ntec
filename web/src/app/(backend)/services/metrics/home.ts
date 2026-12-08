import prisma from "@/backend/services/db";
import { getCurrentPeriod } from "@/backend/services/cycles";
import { countReconciliation } from "@/backend/services/ats";
import { loadCadenceContext, ymdOf } from "@/backend/services/queue/context";
import { addDays, dayStartUtc } from "@/lib/date-only";
import { ymdDate } from "@/lib/outbound/dates";
import { businessDaysBetween, mean } from "@/lib/outbound/metrics";
import { cadenceSectors, cycleHunters, lateTodayBy, weekProspectionWhere } from "./shared";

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
  const companiesOf = weekProspectionWhere(week); // the week's lot (not the day registered)
  const left = ctx.today > endsOn ? 0 : businessDaysBetween(ctx.today < startsOn ? startsOn : ctx.today, endsOn, ctx.holidays);

  const hunters = await cycleHunters(cycle.id);
  const [teamAts, mine] = await Promise.all([
    prisma.at.count({ where: weekAts }),
    actor.memberId ? memberNumbers(actor.memberId, { ...week, cycleId: cycle.id }, weekAts, companiesOf, ctx) : null,
  ]);
  const prospects = !!hunters.find((h) => h.id === actor.memberId)?.prospects;
  return {
    today: ctx.today,
    week: { id: week.id, number: week.number, startsOn, endsOn, atTarget: week.atTarget, companyTarget: week.companyTarget, businessDaysLeft: left },
    team: { ats: teamAts, missing: week.atTarget === null ? null : Math.max(0, week.atTarget - teamAts) },
    // companyTarget: only for who has it (an ingressante after the hackathon doesn't)
    me: mine && { ...mine, companyTarget: prospects ? week.companyTarget : null },
    leadership: actor.leader ? { ...await leaderNumbers(cycle.id, hunters, weekAts, companiesOf, ctx, startsOn, endsOn, now), nextWeek: await nextWeekOf(cycle.id, week.number, hunters) } : null,
  };
}

type HomeWeek = { id: string; number: number; startsOn: Date; endsOn: Date; cycleId: string };

async function memberNumbers(memberId: string, week: HomeWeek, weekAts: object, companiesOf: object, ctx: Awaited<ReturnType<typeof loadCadenceContext>>) {
  const weekId = week.id;
  const [ats, companies, allocation, late, resumptions, cadence] = await Promise.all([
    prisma.at.count({ where: { ...weekAts, hunterId: memberId } }),
    prisma.companyProspection.count({ where: { memberId, ...companiesOf } }),
    prisma.allocation.findUnique({ where: { weekId_memberId: { weekId, memberId } }, select: { sector: { select: { name: true } }, subsector: { select: { name: true } } } }),
    lateTodayBy([memberId], ctx),
    prisma.resumption.count({ where: { resumedAt: null, resumeOn: { lte: ymdDate(ctx.today) }, approach: { memberId } } }),
    cadenceSectors(week, [memberId]),
  ]);
  return {
    ats, companies, lateToday: late.get(memberId) ?? 0, resumptionsDue: resumptions,
    // sector = what they prospect this week; cadenceSector = the companies of the contacts they work now (lot)
    sector: allocation ? allocation.subsector?.name ?? allocation.sector.name : null,
    cadenceSector: cadence.get(memberId) ?? null,
  };
}

async function leaderNumbers(cycleId: string, hunters: Awaited<ReturnType<typeof cycleHunters>>, weekAts: object, companiesOf: object, ctx: Awaited<ReturnType<typeof loadCadenceContext>>, startsOn: string, endsOn: string, now: Date) {
  const ids = hunters.map((h) => h.id);
  const prospectors = hunters.filter((h) => h.prospects).map((h) => h.id);
  const meetings = { type: "DIAGNOSTICO" as const, OR: [{ cycleId }, { cycleId: null }], scheduledCurrent: { gte: dayStartUtc(startsOn, ctx.timezone), lt: dayStartUtc(addDays(endsOn, 1), ctx.timezone) } };
  const [companies, late, noCard, past, done, noShows, queue] = await Promise.all([
    prisma.companyProspection.count({ where: { memberId: { in: prospectors }, ...companiesOf } }),
    lateTodayBy(ids, ctx),
    prisma.at.count({ where: { ...weekAts, pipedriveDealId: null } }),
    prisma.at.count({ where: { ...meetings, scheduledCurrent: { ...meetings.scheduledCurrent, lt: now < meetings.scheduledCurrent.lt ? now : meetings.scheduledCurrent.lt } } }),
    prisma.at.count({ where: { ...meetings, status: "DONE" } }),
    prisma.at.count({ where: { ...meetings, status: "NO_SHOW" } }),
    countReconciliation(),
  ]);
  return {
    hunters: hunters.length,
    // companies against the target: only who has it
    companies, companiesPerHunter: mean(companies, prospectors.length),
    lateTouches: [...late.values()].reduce((s, v) => s + v, 0),
    atsWithoutCard: noCard,
    // meetings of the week (by meeting date): how many already happened, of those that already passed
    meetings: { past, done, noShows },
    reconciliation: queue.total,
  };
}

/**
 * "Preparar a próxima semana" (LO checklist): the week after this one in the cycle, its targets and
 * how many of the hunters with the company target already have a sector. null = not created yet.
 */
async function nextWeekOf(cycleId: string, number: number, hunters: Awaited<ReturnType<typeof cycleHunters>>) {
  const next = await prisma.week.findFirst({ where: { cycleId, number: number + 1 }, select: { id: true, number: true, startsOn: true, endsOn: true, atTarget: true, companyTarget: true } });
  if (!next) return null;
  const prospectors = hunters.filter((h) => h.prospects).map((h) => h.id);
  const allocated = await prisma.allocation.count({ where: { weekId: next.id, memberId: { in: prospectors } } });
  return { id: next.id, number: next.number, startsOn: ymdOf(next.startsOn), endsOn: ymdOf(next.endsOn), atTarget: next.atTarget, companyTarget: next.companyTarget, allocated, toAllocate: prospectors.length };
}
