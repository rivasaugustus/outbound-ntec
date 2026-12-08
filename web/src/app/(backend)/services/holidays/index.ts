import prisma from "@/backend/services/db";
import { forgetCadenceConfig } from "@/backend/services/queue/context";
import type { CreateHolidayInput } from "@/backend/schemas";
import { notFound } from "@/utils/api/server/apiError";

// Holidays are skipped when planning cadence touches (business days, A3).

export async function listHolidays(year?: number) {
  const where = year
    ? { date: { gte: new Date(Date.UTC(year, 0, 1)), lte: new Date(Date.UTC(year, 11, 31)) } }
    : {};
  return prisma.holiday.findMany({ where, orderBy: { date: "asc" } });
}

export async function createHoliday(data: CreateHolidayInput) {
  const holiday = await prisma.holiday.create({ data }); // duplicate date → P2002 → 409
  forgetCadenceConfig();
  return holiday;
}

export async function deleteHoliday(date: Date) {
  const holiday = await prisma.holiday.findUnique({ where: { date } });
  if (!holiday) throw notFound("Feriado");
  const deleted = await prisma.holiday.delete({ where: { date } });
  forgetCadenceConfig();
  return deleted;
}
