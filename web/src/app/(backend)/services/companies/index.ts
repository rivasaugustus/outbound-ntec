import prisma from "@/backend/services/db";
import type { ListCompaniesQuery, RegisterCompaniesInput, UpdateCompanyInput } from "@/backend/schemas";
import { ApiError, conflict, notFound } from "@/utils/api/server/apiError";
import { blockDays, getBlockStatus } from "@/backend/services/company-blocks";
import { getCurrentPeriod } from "@/backend/services/cycles";
import { cleanCompanyName, companyNameKey } from "@/lib/outbound/company-name";
import { todayInTimezone } from "@/lib/outbound/dates";

export { previewCompanies } from "./preview";

// B21: "cumprir a prospecção" = N companies per week. Registering creates (or reuses) the company
// by normalized name and records the hunter's prospection, unless it is blocked (B5, hard block).
// The check runs with the company row locked (FOR UPDATE), so two hunters can't take it at once.

export type RegisterResult = { name: string; status: "created" | "prospected" | "skipped"; reason?: string };

export async function resolveWeek(weekId: string | undefined, cycleId: string | null) {
  if (!weekId) {
    const { week, cycle } = await getCurrentPeriod(cycleId);
    if (!week || !cycle) throw new ApiError(400, "Não há semana atual: peça ao LO para criar as semanas do ciclo");
    if (cycle.status === "CLOSED") throw new ApiError(409, "Ciclo encerrado");
    return week.id;
  }
  const week = await prisma.week.findUnique({ where: { id: weekId }, select: { id: true, cycle: { select: { status: true } } } });
  if (!week) throw notFound("Semana");
  if (week.cycle.status === "CLOSED") throw new ApiError(409, "Ciclo encerrado");
  return week.id;
}

export async function registerCompanies(input: RegisterCompaniesInput, memberId: string | null, cycleId: string | null, now = new Date()): Promise<RegisterResult[]> {
  if (!memberId) throw new ApiError(400, "Seu usuário não tem cadastro de pessoa: peça ao GC");
  const weekId = await resolveWeek(input.weekId, cycleId);
  const today = todayInTimezone();
  const since = new Date(now.getTime() - (await blockDays()) * 86_400_000);
  const results: RegisterResult[] = [];

  for (const raw of input.names) {
    const name = cleanCompanyName(raw);
    const nameKey = companyNameKey(name);
    if (!nameKey) { results.push({ name, status: "skipped", reason: "Nome inválido" }); continue; }
    const r = await prisma.$transaction(async (tx): Promise<RegisterResult> => {
      const existing = await tx.company.findUnique({ where: { nameKey }, select: { id: true } });
      const company = existing ?? await tx.company.create({
        data: { name, nameKey, sectorId: input.sectorId, subsectorId: input.subsectorId ?? null, sizeId: input.sizeId ?? null, gender: input.gender },
        select: { id: true },
      });
      await tx.$queryRaw`SELECT id FROM "company" WHERE id = ${company.id}::uuid FOR UPDATE`;
      if (existing) {
        const block = await getBlockStatus(company.id, memberId, now, today, tx);
        if (block.blocked) return { name, status: "skipped", reason: block.kind === "manual" ? `Bloqueada: ${block.reason}` : `Bloqueada: ${block.by} trabalha nela` };
        const mine = await tx.companyProspection.findFirst({ where: { companyId: company.id, memberId, lastActivityAt: { gte: since } }, select: { id: true } });
        if (mine) return { name, status: "skipped", reason: "Já é sua" };
      }
      await tx.companyProspection.create({ data: { companyId: company.id, memberId, weekId, prospectedOn: today, lastActivityAt: now } });
      return { name, status: existing ? "prospected" : "created" };
    });
    results.push(r);
  }
  return results;
}

/** The hunter's prospections (default: the caller), optionally one week, with contact counts. */
export async function listProspections(q: ListCompaniesQuery, memberId: string) {
  const rows = await prisma.companyProspection.findMany({
    where: { memberId: q.memberId ?? memberId, ...(q.weekId ? { weekId: q.weekId } : {}) },
    orderBy: [{ prospectedOn: "desc" }, { company: { name: "asc" } }],
    select: {
      id: true, weekId: true, prospectedOn: true, lastActivityAt: true,
      week: { select: { number: true } },
      company: {
        select: {
          id: true, name: true, gender: true, sectorId: true, subsectorId: true, sizeId: true,
          sector: { select: { name: true } }, subsector: { select: { name: true } }, size: { select: { label: true } },
        },
      },
      _count: { select: { approaches: true } },
    },
  });
  return rows.map(({ _count, ...r }) => ({ ...r, contacts: _count.approaches }));
}

/** Edit a company: the hunter who prospected it, or leadership. */
export async function updateCompany(id: string, data: UpdateCompanyInput, actor: { memberId: string | null; leader: boolean }) {
  const company = await prisma.company.findUnique({ where: { id }, select: { id: true, sectorId: true } });
  if (!company) throw notFound("Empresa");
  if (!actor.leader) {
    const own = actor.memberId && await prisma.companyProspection.findFirst({ where: { companyId: id, memberId: actor.memberId }, select: { id: true } });
    if (!own) throw new ApiError(403, "Só quem prospectou a empresa (ou a liderança) pode editá-la");
  }
  const { name, ...rest } = data;
  const patch = {
    ...rest,
    ...(name ? { name: cleanCompanyName(name), nameKey: companyNameKey(name) } : {}),
    // changing the sector clears a subsector of the old one (the DB trigger would reject it)
    ...(rest.sectorId && rest.sectorId !== company.sectorId && rest.subsectorId === undefined ? { subsectorId: null } : {}),
  };
  if (name && !patch.nameKey) throw new ApiError(400, "Nome inválido");
  try {
    return await prisma.company.update({ where: { id }, data: patch });
  } catch (e) {
    if ((e as { code?: string }).code === "P2002") throw conflict("Já existe uma empresa com esse nome");
    throw e;
  }
}
