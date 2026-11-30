import prisma from "@/backend/services/db";
import type { CreateCompanyBlockInput } from "@/backend/schemas";
import { ApiError, notFound } from "@/utils/api/server/apiError";
import { cleanCompanyName, companyNameKey } from "@/lib/outbound/company-name";
import { todayInTimezone } from "@/lib/outbound/dates";

// B5: a company is blocked for every other hunter until `companyBlockDays` (default 90) after its
// last activity; the block is hard. Manual blocks (P1: already a client, open Pipedrive card…)
// are set by the LO, with or without an end date.

const DAY_MS = 86_400_000;

type Db = Pick<typeof prisma, "orgConfig" | "companyBlock" | "companyProspection">;

export async function blockDays(db: Db = prisma): Promise<number> {
  const cfg = await db.orgConfig.findUnique({ where: { id: 1 }, select: { companyBlockDays: true } });
  return cfg?.companyBlockDays ?? 90;
}

const activeManual = (today: Date) => ({ OR: [{ until: null }, { until: { gte: today } }] });

/** "Bloqueios de empresa": manual (active) + automatic (worked in the last N days, for reference). */
export async function listCompanyBlocks(now = new Date(), today = todayInTimezone()) {
  const days = await blockDays();
  const since = new Date(now.getTime() - days * DAY_MS);
  const [manual, recent] = await Promise.all([
    prisma.companyBlock.findMany({
      where: activeManual(today),
      orderBy: { createdAt: "desc" },
      include: { company: { select: { id: true, name: true } }, createdBy: { select: { id: true, displayName: true } } },
    }),
    prisma.companyProspection.findMany({
      where: { lastActivityAt: { gte: since } },
      orderBy: { lastActivityAt: "desc" },
      distinct: ["companyId"], // latest prospection per company
      select: {
        lastActivityAt: true,
        company: { select: { id: true, name: true } },
        member: { select: { id: true, displayName: true } },
      },
    }),
  ]);
  const automatic = recent.map((p) => ({ ...p, freesAt: new Date(p.lastActivityAt.getTime() + days * DAY_MS) }));
  return { blockDays: days, manual, automatic };
}

export async function createCompanyBlock(input: CreateCompanyBlockInput, createdById: string | null) {
  if (!createdById) throw new ApiError(400, "Seu usuário não tem cadastro de pessoa: peça ao GC");
  const nameKey = companyNameKey(input.companyName);
  if (!nameKey) throw new ApiError(400, "Nome da empresa inválido");

  return prisma.$transaction(async (tx) => {
    let company = await tx.company.findUnique({ where: { nameKey }, select: { id: true } });
    if (!company) {
      if (!input.sectorId) throw new ApiError(400, "Empresa ainda não cadastrada: informe o setor para bloqueá-la");
      company = await tx.company.create({ data: { name: cleanCompanyName(input.companyName), nameKey, sectorId: input.sectorId }, select: { id: true } });
    }
    return tx.companyBlock.create({
      data: { companyId: company.id, reason: input.reason, until: input.until ?? null, createdById },
      include: { company: { select: { id: true, name: true } } },
    });
  });
}

export async function deleteCompanyBlock(id: string) {
  const block = await prisma.companyBlock.findUnique({ where: { id }, select: { id: true } });
  if (!block) throw notFound("Bloqueio");
  return prisma.companyBlock.delete({ where: { id } });
}

export type BlockStatus =
  | { blocked: false }
  | { blocked: true; kind: "manual"; reason: string; until: Date | null }
  | { blocked: true; kind: "worked"; by: string; freesAt: Date };

/** Can this hunter register (prospect) this company now? Used by company registration (A2). */
export async function getBlockStatus(
  companyId: string, memberId: string, now = new Date(), today = todayInTimezone(), db: Db = prisma
): Promise<BlockStatus> {
  const manual = await db.companyBlock.findFirst({ where: { companyId, ...activeManual(today) }, select: { reason: true, until: true } });
  if (manual) return { blocked: true, kind: "manual", ...manual };

  const days = await blockDays(db);
  const other = await db.companyProspection.findFirst({
    where: { companyId, memberId: { not: memberId }, lastActivityAt: { gte: new Date(now.getTime() - days * DAY_MS) } },
    orderBy: { lastActivityAt: "desc" },
    select: { lastActivityAt: true, member: { select: { displayName: true } } },
  });
  if (other) return { blocked: true, kind: "worked", by: other.member.displayName, freesAt: new Date(other.lastActivityAt.getTime() + days * DAY_MS) };
  return { blocked: false };
}
