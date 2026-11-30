import prisma from "@/backend/services/db";
import type { CreateSectorInput, UpdateSectorInput } from "@/backend/schemas";
import { ApiError, conflict, notFound } from "@/utils/api/server/apiError";

// Two levels (sector › subsector): enforced by the sector_check_depth trigger, checked here first
// for a readable 400. Same name under the same parent → unique index → 409.
// A sector in use is deactivated, not deleted.

const counts = { _count: { select: { companiesAsSector: true, companiesAsSubsector: true } } } as const;

/** Tree: top-level sectors with their subsectors, each with the number of companies. */
export async function listSectors() {
  const rows = await prisma.sector.findMany({
    where: { parentId: null },
    orderBy: [{ sort: "asc" }, { name: "asc" }],
    include: { ...counts, children: { orderBy: [{ sort: "asc" }, { name: "asc" }], include: counts } },
  });
  return rows.map(({ _count, children, ...s }) => ({
    ...s,
    companies: _count.companiesAsSector,
    subsectors: children.map(({ _count: c, ...sub }) => ({ ...sub, companies: c.companiesAsSubsector })),
  }));
}

export async function createSector({ parentId, ...data }: CreateSectorInput) {
  if (parentId) {
    const parent = await prisma.sector.findUnique({ where: { id: parentId }, select: { parentId: true } });
    if (!parent) throw notFound("Setor");
    if (parent.parentId !== null) throw new ApiError(400, "Subsetor não pode ter subsetores (são só dois níveis)");
  }
  return prisma.sector.create({ data: { ...data, parentId: parentId ?? null } });
}

export async function updateSector(id: string, data: UpdateSectorInput) {
  const sector = await prisma.sector.findUnique({ where: { id }, select: { id: true } });
  if (!sector) throw notFound("Setor");
  return prisma.sector.update({ where: { id }, data });
}

/** Only a sector nothing points to (companies, allocations, templates, subsectors). */
export async function deleteSector(id: string) {
  const sector = await prisma.sector.findUnique({
    where: { id },
    select: {
      _count: {
        select: {
          children: true, companiesAsSector: true, companiesAsSubsector: true,
          allocationsSector: true, allocationsSubsector: true, templates: true,
        },
      },
    },
  });
  if (!sector) throw notFound("Setor");
  const c = sector._count;
  if (c.children) throw conflict("Remova ou mova os subsetores antes de excluir o setor");
  if (c.companiesAsSector + c.companiesAsSubsector + c.allocationsSector + c.allocationsSubsector + c.templates > 0) {
    throw conflict("Setor em uso (empresas, alocações ou modelos): desative em vez de excluir");
  }
  return prisma.sector.delete({ where: { id } });
}
