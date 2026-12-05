import prisma from "@/backend/services/db";
import { nextTouchOf, planSelect, type CadenceContext } from "@/backend/services/queue/context";
import type { AdvanceCard } from "@/lib/outbound/metrics";

// Pieces shared by the panel, Evolução and Início (A5a/A5b).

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

