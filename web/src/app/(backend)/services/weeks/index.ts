import prisma from "@/backend/services/db";
import type { CreateWeekInput, UpdateWeekInput } from "@/backend/schemas";
import { ApiError, conflict, notFound } from "@/utils/api/server/apiError";
import { isWithin, todayInTimezone } from "@/lib/outbound/dates";
import { mondayOf } from "@/backend/services/metrics/hunter-week";

// B20–B22: the LO sets week dates (free, no overlap inside a cycle: week_no_overlap),
// the N companies per hunter (companyTarget) and the team AT goal (atTarget) week by week.
// Past weeks keep their dates locked; their targets can still be corrected. A week fits in one
// Monday→Sunday week: the Competição counts it from the Monday of its start (2026-12-15: a week
// started on a Sunday was counted as the week before).

export async function listWeeks(cycleId: string) {
  const cycle = await prisma.cycle.findUnique({ where: { id: cycleId }, select: { id: true } });
  if (!cycle) throw notFound("Ciclo");
  return prisma.week.findMany({ where: { cycleId }, orderBy: { number: "asc" } });
}

function assertInsideCycle(cycle: { startsOn: Date; endsOn: Date | null }, startsOn: Date, endsOn: Date) {
  if (!isWithin(startsOn, cycle.startsOn, cycle.endsOn) || !isWithin(endsOn, cycle.startsOn, cycle.endsOn)) {
    throw new ApiError(400, "A semana precisa estar dentro das datas do ciclo");
  }
  const ymd = (d: Date) => d.toISOString().slice(0, 10);
  if (mondayOf(ymd(startsOn)) !== mondayOf(ymd(endsOn))) {
    throw new ApiError(400, "Início e fim precisam estar na mesma semana, de segunda a domingo");
  }
}

export async function createWeek(cycleId: string, data: CreateWeekInput) {
  const cycle = await prisma.cycle.findUnique({ where: { id: cycleId } });
  if (!cycle) throw notFound("Ciclo");
  if (cycle.status === "CLOSED") throw conflict("Ciclo encerrado não recebe novas semanas");
  assertInsideCycle(cycle, data.startsOn, data.endsOn);

  let number = data.number;
  if (number === undefined) {
    const last = await prisma.week.findFirst({ where: { cycleId }, orderBy: { number: "desc" }, select: { number: true } });
    number = (last?.number ?? 0) + 1;
  }
  return prisma.week.create({ data: { ...data, number, cycleId } });
}

async function findWithCycle(id: string) {
  const week = await prisma.week.findUnique({ where: { id }, include: { cycle: true } });
  if (!week) throw notFound("Semana");
  return week;
}

export async function updateWeek(id: string, data: UpdateWeekInput, today = todayInTimezone()) {
  const week = await findWithCycle(id);
  if (week.cycle.status === "CLOSED") throw conflict("Ciclo encerrado não pode ser alterado");

  const changesDates = data.startsOn !== undefined || data.endsOn !== undefined;
  if (changesDates) {
    if (week.endsOn < today) throw conflict("Semana passada tem as datas travadas; só as metas podem ser corrigidas");
    const startsOn = data.startsOn ?? week.startsOn;
    const endsOn = data.endsOn ?? week.endsOn;
    if (endsOn < startsOn) throw new ApiError(400, "A data final deve ser igual ou posterior à inicial");
    assertInsideCycle(week.cycle, startsOn, endsOn);
  }
  return prisma.week.update({ where: { id }, data });
}

export async function deleteWeek(id: string, today = todayInTimezone()) {
  const week = await findWithCycle(id);
  if (week.startsOn <= today) throw conflict("Só semanas que ainda não começaram podem ser removidas");
  return prisma.week.delete({ where: { id } }); // in-use weeks fail with FK → 409
}
