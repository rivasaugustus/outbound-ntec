import prisma from "@/backend/services/db";
import type { CommitImportInput } from "@/backend/schemas";
import { ApiError } from "@/utils/api/server/apiError";
import { getBlockStatus } from "@/backend/services/company-blocks";
import { resolveWeek } from "@/backend/services/companies";
import { loadCompiledRules } from "@/backend/services/personas";
import { personNameKey } from "@/lib/outbound/linkedin";
import { suggestPersona } from "@/lib/outbound/persona";
import { todayInTimezone } from "@/lib/outbound/dates";

export { previewImport } from "./preview";

// Saves the import (B6, B7, B14): each row becomes an approach of the hunter in the cycle/week.
// - Lot (user decision 2026-12-08): the approach links to the hunter's latest prospection of the
//   company (by prospectedOn); its week is the contact's lot (lib/outbound/lot.ts), as a rule week n-1.
// - With a company: it must be one of the hunter's companies and not blocked; the contact is reused
//   when name + company match (B6), the approach starts the cadence today, and the company's last
//   activity moves to now (extends the 90-day window, B5).
// - Without a company ("sem empresa"): a new contact that waits until the hunter completes it.
// Rows that can't be saved are skipped with a reason; the rest still go in.

const d = (ymd: string) => new Date(`${ymd}T00:00:00.000Z`);

export type ImportResult = { imported: number; inCadence: number; withoutCompany: number; skipped: { name: string; reason: string }[] };

export async function commitImport({ rows }: CommitImportInput, memberId: string | null, cycleId: string | null, now = new Date()): Promise<ImportResult> {
  if (!memberId) throw new ApiError(400, "Seu usuário não tem cadastro de pessoa: peça ao GC");
  const weekId = await resolveWeek(undefined, cycleId);
  const week = await prisma.week.findUniqueOrThrow({ where: { id: weekId }, select: { cycleId: true } });
  const [rules, personas] = await Promise.all([
    loadCompiledRules(),
    prisma.persona.findMany({ where: { active: true }, select: { id: true, code: true } }),
  ]);
  const idByCode = new Map(personas.map((p) => [p.code, p.id]));
  const today = todayInTimezone();
  const result: ImportResult = { imported: 0, inCadence: 0, withoutCompany: 0, skipped: [] };

  for (const row of rows) {
    const suggestedId = idByCode.get(suggestPersona(row.jobTitle, row.headline, rules)) ?? null;
    const skip = (reason: string) => { result.skipped.push({ name: row.name, reason }); };

    let prospectionId: string | null = null;
    if (row.companyId) {
      const prospection = await prisma.companyProspection.findFirst({
        where: { companyId: row.companyId, memberId }, orderBy: [{ prospectedOn: "desc" }, { lastActivityAt: "desc" }], select: { id: true },
      });
      if (!prospection) { skip("A empresa não é sua: cadastre-a em Empresas"); continue; }
      const block = await getBlockStatus(row.companyId, memberId, now, today);
      if (block.blocked) { skip(block.kind === "manual" ? `Empresa bloqueada: ${block.reason}` : `Empresa bloqueada: ${block.by} trabalha nela`); continue; }
      prospectionId = prospection.id;
    }

    const saved = await prisma.$transaction(async (tx) => {
      const nameKey = personNameKey(row.name);
      const existing = row.companyId
        ? await tx.contact.findFirst({ where: { companyId: row.companyId, nameKey }, select: { id: true } })
        : null;
      if (existing) {
        const dup = await tx.approach.findFirst({ where: { contactId: existing.id, memberId, cycleId: week.cycleId }, select: { id: true } });
        if (dup) return "duplicate" as const;
      }
      const contact = existing ?? await tx.contact.create({
        data: {
          name: row.name, nameKey, companyId: row.companyId, jobTitle: row.jobTitle, headline: row.headline,
          // personaId only when the hunter changed it; otherwise it stays "sugerida" (old app; B14)
          personaSuggestedId: suggestedId, personaId: row.personaId && row.personaId !== suggestedId ? row.personaId : null,
        },
        select: { id: true },
      });
      await tx.approach.create({
        data: {
          contactId: contact.id, memberId, cycleId: week.cycleId, weekId, companyProspectionId: prospectionId,
          status: row.companyId ? "IN_CADENCE" : "WAITING",
          connectedOn: row.connectedAt ? d(row.connectedAt) : null,
          cadenceStartOn: row.companyId ? today : null,
        },
      });
      if (prospectionId) await tx.companyProspection.update({ where: { id: prospectionId }, data: { lastActivityAt: now } });
      return "ok" as const;
    });

    if (saved === "duplicate") { skip("Já importado neste ciclo"); continue; }
    result.imported++;
    if (row.companyId) result.inCadence++; else result.withoutCompany++;
  }
  return result;
}
