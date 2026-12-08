import prisma from "@/backend/services/db";
import { lotWeekId, type LotSource, type LotWeekSpan } from "@/lib/outbound/lot";

/** Fields of an approach its lot needs (select them with `lotSelect`). */
export const lotSelect = { cycleId: true, companyProspection: { select: { weekId: true, prospectedOn: true } } } as const;

/**
 * The lot week of each approach (lib/outbound/lot.ts), with one query for the prospections that have
 * no weekId (the weeks of their cycles that contain those days).
 */
export async function lotWeeksOf<A extends LotSource & { id: string }>(approaches: readonly A[]): Promise<Map<string, string | null>> {
  const loose = approaches.filter((a) => a.companyProspection && !a.companyProspection.weekId);
  const weeks: LotWeekSpan[] = loose.length
    ? await prisma.week.findMany({
      where: { OR: loose.map((a) => ({ cycleId: a.cycleId, startsOn: { lte: a.companyProspection!.prospectedOn }, endsOn: { gte: a.companyProspection!.prospectedOn } })) },
      select: { id: true, cycleId: true, startsOn: true, endsOn: true },
    })
    : [];
  return new Map(approaches.map((a) => [a.id, lotWeekId(a, weeks)]));
}
