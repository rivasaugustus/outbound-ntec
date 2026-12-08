import prisma from "@/backend/services/db";
import { companyNameKey, parseCompanyLines, significantWords, similarCompany } from "@/lib/outbound/company-name";
import { blockDays, getBlockStatus } from "@/backend/services/company-blocks";
import { ddmm } from "@/lib/date-only";

// "Prévia" of the batch: what happens to each pasted line before anything is saved.
//   new       → created and counted as your prospection
//   similar   → created too, but looks like an existing company: check first (B5a)
//   free      → already registered but not worked in the block window: becomes your prospection
//   mine      → you already have it (ignored)
//   blocked   → manual block, or another hunter worked it in the window (ignored, B5)

export type PreviewStatus = "new" | "similar" | "free" | "mine" | "blocked";
export type PreviewRow = { name: string; nameKey: string; status: PreviewStatus; note: string };

export async function previewCompanies(text: string, memberId: string): Promise<PreviewRow[]> {
  const names = parseCompanyLines(text);
  const keys = names.map(companyNameKey);
  const words = [...new Set(keys.flatMap(significantWords))];
  const [exact, candidates] = await Promise.all([
    prisma.company.findMany({ where: { nameKey: { in: keys } }, select: { id: true, name: true, nameKey: true } }),
    words.length
      ? prisma.company.findMany({ where: { OR: words.map((w) => ({ nameKey: { contains: w } })) }, select: { name: true, nameKey: true }, take: 500 })
      : Promise.resolve([]),
  ]);
  const byKey = new Map(exact.map((c) => [c.nameKey, c]));
  const since = new Date(Date.now() - (await blockDays()) * 86_400_000);

  return Promise.all(names.map(async (name, i): Promise<PreviewRow> => {
    const nameKey = keys[i];
    const existing = byKey.get(nameKey);
    if (!existing) {
      const sim = similarCompany(nameKey, candidates);
      return sim ? { name, nameKey, status: "similar", note: `Nova · parecida com: ${sim.name}` } : { name, nameKey, status: "new", note: "Nova" };
    }
    // yours = you worked it inside the block window; older than that it's a fresh prospection
    const mine = await prisma.companyProspection.findFirst({ where: { companyId: existing.id, memberId, lastActivityAt: { gte: since } }, select: { id: true } });
    const block = await getBlockStatus(existing.id, memberId);
    if (block.blocked) {
      const note = block.kind === "manual"
        ? `Bloqueada · ${block.reason.toLowerCase()}${block.until ? ` até ${ddmm(block.until.toISOString())}` : ""}`
        : `Bloqueada · ${block.by} trabalha nela · libera em ${ddmm(block.freesAt.toISOString())}`;
      return { name, nameKey, status: "blocked", note };
    }
    if (mine) return { name, nameKey, status: "mine", note: `Já é sua (${existing.name})` };
    return { name, nameKey, status: "free", note: `Já cadastrada (${existing.name}), livre: entra como sua` };
  }));
}
