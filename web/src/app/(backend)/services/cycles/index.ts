import prisma from "@/backend/services/db";
import type { CreateCycleInput, UpdateCycleInput } from "@/backend/schemas";
import { conflict, notFound } from "@/utils/api/server/apiError";
import { todayInTimezone } from "@/lib/outbound/dates";

// B20: the LO defines cycles (free dates). Only one ACTIVE period and no date overlap
// are enforced by the DB (cycle_one_active, cycle_no_overlap) and surface as 409.

export async function listCycles() {
  return prisma.cycle.findMany({
    orderBy: { startsOn: "desc" },
    include: { _count: { select: { weeks: true } } },
  });
}

export async function getCycle(id: string) {
  const cycle = await prisma.cycle.findUnique({
    where: { id },
    include: { weeks: { orderBy: { number: "asc" } } },
  });
  if (!cycle) throw notFound("Ciclo");
  return cycle;
}

export async function createCycle(data: CreateCycleInput) {
  return prisma.cycle.create({ data: { ...data, status: "PLANNED" } });
}

async function findOrThrow(id: string) {
  const cycle = await prisma.cycle.findUnique({ where: { id } });
  if (!cycle) throw notFound("Ciclo");
  return cycle;
}

export async function updateCycle(id: string, data: UpdateCycleInput) {
  const cycle = await findOrThrow(id);
  if (cycle.status === "CLOSED") throw conflict("Ciclo encerrado não pode ser alterado");
  return prisma.cycle.update({ where: { id }, data });
}

export async function activateCycle(id: string) {
  const cycle = await findOrThrow(id);
  if (cycle.status !== "PLANNED") throw conflict("Só um ciclo planejado pode ser ativado");
  const active = await prisma.cycle.findFirst({ where: { status: "ACTIVE" }, select: { code: true } });
  if (active) throw conflict(`Já existe um período ativo (${active.code}). Encerre-o antes de ativar outro.`);
  return prisma.cycle.update({ where: { id }, data: { status: "ACTIVE" } });
}

// Freezing the official scoreboard (cycle_snapshot) comes with the metrics in A5.
export async function closeCycle(id: string) {
  const cycle = await findOrThrow(id);
  if (cycle.status !== "ACTIVE") throw conflict("Só o ciclo ativo pode ser encerrado");
  return prisma.cycle.update({ where: { id }, data: { status: "CLOSED", closedAt: new Date() } });
}

export type CurrentPeriod = {
  cycle: { id: string; code: string; name: string; kind: string; status: string } | null;
  week: { id: string; number: number; startsOn: Date; endsOn: Date } | null;
};

/**
 * Cycle and week shown in the app header: the given cycle (the person's, from access), else the
 * active one. Week = the last one that has started (so weekends and gaps keep the previous week);
 * before the first week starts, the first week.
 */
export async function getCurrentPeriod(cycleId: string | null, today = todayInTimezone()): Promise<CurrentPeriod> {
  const select = { id: true, code: true, name: true, kind: true, status: true } as const;
  const cycle = cycleId
    ? await prisma.cycle.findUnique({ where: { id: cycleId }, select })
    : await prisma.cycle.findFirst({ where: { status: "ACTIVE" }, select });
  if (!cycle) return { cycle: null, week: null };

  const weekSelect = { id: true, number: true, startsOn: true, endsOn: true } as const;
  const week =
    (await prisma.week.findFirst({ where: { cycleId: cycle.id, startsOn: { lte: today } }, orderBy: { number: "desc" }, select: weekSelect })) ??
    (await prisma.week.findFirst({ where: { cycleId: cycle.id }, orderBy: { number: "asc" }, select: weekSelect }));
  return { cycle, week };
}
