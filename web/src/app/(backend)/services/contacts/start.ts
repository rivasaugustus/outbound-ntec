import type { Prisma } from "@/generated/prisma/client";
import { getBlockStatus } from "@/backend/services/company-blocks";
import { todayInTimezone } from "@/lib/outbound/dates";

type Tx = Prisma.TransactionClient;

export type StartOutcome = "started" | "not-waiting" | "no-company" | "not-hunters-company" | "blocked";

/**
 * Starts the cadence of a WAITING approach that is ready (user decision 2026-12-14): its contact has a
 * company, the hunter prospected it (company_prospection) and it isn't blocked for them. The cadence
 * starts today (org timezone) and links the latest prospection, like an import with a company. In the
 * old app a waiting contact was already in the LinkedIn 1 queue, so nothing else may keep it waiting.
 */
export async function startIfReady(tx: Tx, approachId: string, now = new Date()): Promise<StartOutcome> {
  const a = await tx.approach.findUnique({ where: { id: approachId }, select: { status: true, cadenceStartOn: true, memberId: true, contact: { select: { companyId: true } } } });
  if (!a || a.status !== "WAITING" || a.cadenceStartOn) return "not-waiting";
  const companyId = a.contact.companyId;
  if (!companyId) return "no-company";
  const prospection = await tx.companyProspection.findFirst({
    where: { companyId, memberId: a.memberId }, orderBy: [{ prospectedOn: "desc" }, { lastActivityAt: "desc" }], select: { id: true },
  });
  if (!prospection) return "not-hunters-company";
  const timezone = (await tx.orgConfig.findUnique({ where: { id: 1 }, select: { timezone: true } }))?.timezone ?? "America/Sao_Paulo";
  const today = todayInTimezone(timezone, now);
  const block = await getBlockStatus(companyId, a.memberId, now, today, tx);
  if (block.blocked) return "blocked";
  await tx.approach.update({ where: { id: approachId }, data: { status: "IN_CADENCE", cadenceStartOn: today, companyProspectionId: prospection.id } });
  await tx.companyProspection.update({ where: { id: prospection.id }, data: { lastActivityAt: now } });
  return "started";
}
