import prisma from "@/backend/services/db";
import { nextTouchOf, planSelect, ymdOf, type CadenceContext } from "@/backend/services/queue/context";
import { mostFrequent } from "@/lib/outbound/lot";
import { touchesByLot } from "./queries";
import type { AdvanceCard } from "@/lib/outbound/metrics";

// Pieces shared by the panel, Evolução and Início (A5a/A5b).

/**
 * Companies of a week (the weekly company target): the prospections of that LOT, i.e. the week the
 * hunter chose when registering them (user decision 2026-12-08), not the day they registered. A
 * prospection without a week (old data outside any cycle) falls back to its day.
 */
export const weekProspectionWhere = (week: { id: string; startsOn: Date; endsOn: Date }) => ({
  OR: [{ weekId: week.id }, { weekId: null, prospectedOn: { gte: week.startsOn, lte: week.endsOn } }],
});

/**
 * Hunters of a cycle = its members with HUNTER or INGRESSANTE, by name. `prospects` = the weekly
 * company target applies (B21): hunters, and ingressantes only in a hackathon (after it they just
 * continue their cadence, B20; the prototype says the target doesn't apply to them).
 */
export async function cycleHunters(cycleId: string) {
  const members = await prisma.cycleMember.findMany({
    where: { cycleId, roles: { hasSome: ["HUNTER", "INGRESSANTE"] } },
    select: { roles: true, cycle: { select: { kind: true } }, member: { select: { id: true, displayName: true, login: true } } },
  });
  return members
    .map((m) => ({ ...m.member, prospects: m.roles.includes("HUNTER") || m.cycle.kind === "HACKATHON" }))
    .sort((a, b) => a.displayName.localeCompare(b.displayName));
}

/** Late next touches right now per hunter (IN_CADENCE approaches, same rule as Envios de hoje). */
export async function lateTodayBy(memberIds: string[], ctx: CadenceContext) {
  const inCadence = await prisma.approach.findMany({ where: { memberId: { in: memberIds }, status: "IN_CADENCE" }, select: planSelect });
  const late = new Map<string, number>();
  for (const a of inCadence) if (nextTouchOf(a, ctx)?.late) late.set(a.memberId, (late.get(a.memberId) ?? 0) + 1);
  return late;
}

/** Q10: ATs whose card reached an advance stage, from the mirrored history (pd_deal_stage). */
export async function advanceCards(dealIds: number[]) {
  const [stages, deals, adv] = await Promise.all([
    dealIds.length ? prisma.pdDealStage.findMany({ where: { dealId: { in: dealIds } }, select: { dealId: true, stageId: true } }) : [],
    dealIds.length ? prisma.pdDeal.findMany({ where: { dealId: { in: dealIds } }, select: { dealId: true, status: true } }) : [],
    prisma.pipedriveStage.findMany({ where: { countsAsAdvance: true }, select: { stageId: true } }),
  ]);
  const cards = new Map<number, AdvanceCard>(deals.map((d) => [d.dealId, { status: d.status, stageIds: stages.filter((s) => s.dealId === d.dealId).map((s) => s.stageId) }]));
  return { cards, advanceStages: new Set(adv.map((s) => s.stageId)) };
}


/**
 * Setor da cadência (user decision 2026-12-08): the sector of the companies whose contacts a hunter is
 * working now = their allocation in the lot week (lib/outbound/lot.ts) of the contacts they sent
 * touches to in the week (the most frequent lot). Without touches yet: their allocation in week n-1.
 * Name of the subsector when there is one, else of the sector; null = no allocation there.
 */
export async function cadenceSectors(week: { cycleId: string; number: number; startsOn: Date; endsOn: Date }, memberIds: string[]) {
  if (!memberIds.length) return new Map<string, string | null>();
  const [touched, previous] = await Promise.all([
    touchesByLot(week.cycleId, ymdOf(week.startsOn), ymdOf(week.endsOn)),
    prisma.week.findFirst({ where: { cycleId: week.cycleId, number: week.number - 1 }, select: { id: true } }),
  ]);
  const lotOf = new Map(memberIds.map((m) => [m, mostFrequent(touched.filter((t) => t.memberId === m).map((t) => ({ key: t.lotWeekId, n: t.sent }))) ?? previous?.id ?? null]));
  const pairs = [...lotOf].flatMap(([memberId, weekId]) => (weekId ? [{ memberId, weekId }] : []));
  const allocations = pairs.length
    ? await prisma.allocation.findMany({ where: { OR: pairs }, select: { weekId: true, memberId: true, sector: { select: { name: true } }, subsector: { select: { name: true } } } })
    : [];
  const name = new Map(allocations.map((a) => [`${a.weekId}|${a.memberId}`, a.subsector?.name ?? a.sector.name]));
  return new Map(memberIds.map((m) => [m, name.get(`${lotOf.get(m)}|${m}`) ?? null]));
}
