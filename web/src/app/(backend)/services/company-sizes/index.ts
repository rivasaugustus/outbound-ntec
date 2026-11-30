import prisma from "@/backend/services/db";
import type { CreateCompanySizeInput, UpdateCompanySizeInput } from "@/backend/schemas";
import { conflict, notFound } from "@/utils/api/server/apiError";

export async function listCompanySizes() {
  const rows = await prisma.companySize.findMany({
    orderBy: [{ sort: "asc" }, { label: "asc" }],
    include: { _count: { select: { companies: true } } },
  });
  return rows.map(({ _count, ...s }) => ({ ...s, companies: _count.companies }));
}

export async function createCompanySize(data: CreateCompanySizeInput) {
  return prisma.companySize.create({ data }); // duplicate code → 409
}

export async function updateCompanySize(id: string, data: UpdateCompanySizeInput) {
  const size = await prisma.companySize.findUnique({ where: { id }, select: { id: true } });
  if (!size) throw notFound("Porte");
  return prisma.companySize.update({ where: { id }, data });
}

export async function deleteCompanySize(id: string) {
  const size = await prisma.companySize.findUnique({ where: { id }, select: { _count: { select: { companies: true } } } });
  if (!size) throw notFound("Porte");
  if (size._count.companies) throw conflict("Porte em uso: desative em vez de excluir");
  return prisma.companySize.delete({ where: { id } });
}
