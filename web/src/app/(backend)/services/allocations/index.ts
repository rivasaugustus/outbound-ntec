import prisma from "@/backend/services/db";
import type { SetAllocationInput } from "@/backend/schemas";
import { ApiError, conflict, notFound } from "@/utils/api/server/apiError";
import { inheritedVariant } from "@/backend/services/experiments";

// B3 + §7: the LO allocates each hunter to a sector (optionally a subsector) per week.
// Several hunters can share a sector. Analysis by sector uses the company's sector (B19), not this.

const PROSPECTOR_ROLES = ["HUNTER", "INGRESSANTE"] as const;

const allocationSelect = {
  id: true, weekId: true, memberId: true, sectorId: true, subsectorId: true, experimentVariantId: true,
  member: { select: { displayName: true } },
  sector: { select: { name: true } },
  subsector: { select: { name: true } },
} as const;

async function weekWithCycle(weekId: string) {
  const week = await prisma.week.findUnique({ where: { id: weekId }, include: { cycle: true } });
  if (!week) throw notFound("Semana");
  return week;
}

function assertEditable(week: { cycle: { status: string } }) {
  if (week.cycle.status === "CLOSED") throw conflict("Ciclo encerrado: alocações não podem mudar");
}

export async function listAllocations(weekId: string) {
  await weekWithCycle(weekId);
  return prisma.allocation.findMany({ where: { weekId }, select: allocationSelect, orderBy: { member: { displayName: "asc" } } });
}

/** Mirrors the DB trigger check_sector_pair with a readable 400. */
async function assertSectorPair(sectorId: string, subsectorId: string | null | undefined) {
  const sector = await prisma.sector.findUnique({ where: { id: sectorId }, select: { parentId: true, active: true } });
  if (!sector) throw notFound("Setor");
  if (sector.parentId !== null) throw new ApiError(400, "Escolha um setor de 1º nível (o subsetor vai em subsectorId)");
  if (!sector.active) throw new ApiError(400, "Setor desativado");
  if (subsectorId) {
    const sub = await prisma.sector.findUnique({ where: { id: subsectorId }, select: { parentId: true, active: true } });
    if (!sub || sub.parentId !== sectorId) throw new ApiError(400, "O subsetor não pertence ao setor escolhido");
    if (!sub.active) throw new ApiError(400, "Subsetor desativado");
  }
}

export async function setAllocation(weekId: string, memberId: string, data: SetAllocationInput) {
  const week = await weekWithCycle(weekId);
  assertEditable(week);
  const membership = await prisma.cycleMember.findUnique({
    where: { cycleId_memberId: { cycleId: week.cycleId, memberId } },
    select: { roles: true },
  });
  if (!membership || !membership.roles.some((r) => (PROSPECTOR_ROLES as readonly string[]).includes(r))) {
    throw new ApiError(400, "Só hunters e ingressantes do ciclo recebem alocação");
  }
  await assertSectorPair(data.sectorId, data.subsectorId);

  const values = { sectorId: data.sectorId, subsectorId: data.subsectorId ?? null };
  return prisma.allocation.upsert({
    where: { weekId_memberId: { weekId, memberId } },
    update: values,
    // a week allocated after the A/B test was set up gets the hunter's variant of that test
    create: { weekId, memberId, ...values, experimentVariantId: await inheritedVariant(weekId, memberId) },
    select: allocationSelect,
  });
}

export async function removeAllocation(weekId: string, memberId: string) {
  const week = await weekWithCycle(weekId);
  assertEditable(week);
  const { count } = await prisma.allocation.deleteMany({ where: { weekId, memberId } });
  if (!count) throw notFound("Alocação");
  return { weekId, memberId };
}

/** Replaces the target week's allocations with a copy of another week of the same cycle (the A/B variant is the one of a test covering the target week, not copied). */
export async function copyAllocations(weekId: string, fromWeekId: string) {
  if (weekId === fromWeekId) throw new ApiError(400, "Escolha outra semana de origem");
  const [week, from] = await Promise.all([weekWithCycle(weekId), weekWithCycle(fromWeekId)]);
  assertEditable(week);
  if (week.cycleId !== from.cycleId) throw new ApiError(400, "As semanas precisam ser do mesmo ciclo");

  const source = await prisma.allocation.findMany({ where: { weekId: fromWeekId }, select: { memberId: true, sectorId: true, subsectorId: true } });
  await prisma.$transaction(async (tx) => {
    // the target week's own variant first: it may be the only record of the hunter in a test
    const kept = new Map((await tx.allocation.findMany({ where: { weekId, NOT: { experimentVariantId: null } }, select: { memberId: true, experimentVariantId: true } })).map((a) => [a.memberId, a.experimentVariantId]));
    await tx.allocation.deleteMany({ where: { weekId } });
    const data = [];
    for (const a of source) data.push({ ...a, weekId, experimentVariantId: kept.get(a.memberId) ?? await inheritedVariant(weekId, a.memberId, tx) });
    await tx.allocation.createMany({ data });
  });
  return listAllocations(weekId);
}
