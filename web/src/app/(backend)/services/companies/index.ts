import prisma from "@/backend/services/db";
import type { ListCompaniesQuery, MoveProspectionsInput, RegisterCompaniesInput, UpdateCompanyInput } from "@/backend/schemas";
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

type ProspectionWeek = { id: string; cycleId: string; startsOn: Date; endsOn: Date };

/**
 * The week a prospection belongs to, chosen by the hunter (user decision 2026-12-08: companies
 * registered on Monday may be last week's work). Not a future week, not of a closed cycle.
 */
async function prospectionWeek(weekId: string, today: Date): Promise<ProspectionWeek> {
  const week = await prisma.week.findUnique({ where: { id: weekId }, select: { id: true, cycleId: true, startsOn: true, endsOn: true, cycle: { select: { status: true } } } });
  if (!week) throw notFound("Semana");
  if (week.cycle.status === "CLOSED") throw new ApiError(409, "Ciclo encerrado");
  if (week.startsOn > today) throw new ApiError(400, "Essa semana ainda não começou");
  return { id: week.id, cycleId: week.cycleId, startsOn: week.startsOn, endsOn: week.endsOn };
}

/** The prospection date for its week: today inside the week, else the week's last day. */
export const prospectedOnFor = (week: { startsOn: Date; endsOn: Date }, today: Date) => (today <= week.endsOn ? today : week.endsOn);

export async function registerCompanies(input: RegisterCompaniesInput, memberId: string | null, now = new Date()): Promise<RegisterResult[]> {
  if (!memberId) throw new ApiError(400, "Seu usuário não tem cadastro de pessoa: peça ao GC");
  const today = todayInTimezone(undefined, now);
  const week = await prospectionWeek(input.weekId, today);
  const prospectedOn = prospectedOnFor(week, today);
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
      await tx.companyProspection.create({ data: { companyId: company.id, memberId, weekId: week.id, prospectedOn, lastActivityAt: now } });
      return { name, status: existing ? "prospected" : "created" };
    });
    results.push(r);
  }
  return results;
}

/**
 * Move prospections to the week they really belong to (the hunter's own; leadership any). Same rules
 * as registering; the week must be of the prospection's cycle. The lot of their contacts follows.
 * `lastActivityAt` is kept, so the company block doesn't change.
 */
export async function moveProspections(input: MoveProspectionsInput, actor: { memberId: string | null; leader: boolean }, now = new Date()) {
  const today = todayInTimezone(undefined, now);
  const week = await prospectionWeek(input.weekId, today);
  const ids = [...new Set(input.ids)];
  const rows = await prisma.companyProspection.findMany({ where: { id: { in: ids } }, select: { id: true, memberId: true, week: { select: { cycleId: true } } } });
  if (rows.length !== ids.length) throw notFound("Prospecção");
  if (!actor.leader && rows.some((r) => r.memberId !== actor.memberId)) throw new ApiError(403, "Só quem prospectou a empresa (ou a liderança) pode mudar a semana");
  if (rows.some((r) => r.week && r.week.cycleId !== week.cycleId)) throw new ApiError(400, "A semana precisa ser do mesmo ciclo da prospecção");
  const { count } = await prisma.companyProspection.updateMany({ where: { id: { in: ids } }, data: { weekId: week.id, prospectedOn: prospectedOnFor(week, today) } });
  return { moved: count };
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
