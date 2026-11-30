import prisma from "@/backend/services/db";
import { getBlockStatus } from "@/backend/services/company-blocks";
import { loadCompiledRules } from "@/backend/services/personas";
import { companyFromHeadline } from "@/lib/outbound/company-from-headline";
import { companyNameKey, matchCompany } from "@/lib/outbound/company-name";
import { contactKey, jobTitleFromHeadline, parseLinkedInConnections } from "@/lib/outbound/linkedin";
import { suggestPersona } from "@/lib/outbound/persona";

// Import preview (old buildImportRows): which pasted connections are new, already imported, out of
// the date filter or without a date; the company suggested from the hunter's own companies (else a
// name guessed from the headline, shown as a hint); and the persona suggested by the rules (B14).

export type ImportStatus = "new" | "duplicate" | "filtered" | "noDate" | "blocked";
export type ImportPreviewRow = {
  key: string; name: string; headline: string; connectedAt: string | null; jobTitle: string; status: ImportStatus;
  company: { id: string; name: string } | null; companyGuess: string | null; blockedNote: string | null;
  persona: { id: string; label: string } | null;
};

export async function previewImport(text: string, fromDate: string | null, memberId: string, now = new Date()): Promise<ImportPreviewRow[]> {
  const parsed = parseLinkedInConnections(text, now);
  if (!parsed.length) return [];
  const [mine, existing, rules, personas] = await Promise.all([
    prisma.companyProspection.findMany({ where: { memberId }, distinct: ["companyId"], select: { company: { select: { id: true, name: true, nameKey: true } } } }),
    prisma.approach.findMany({ where: { memberId }, select: { contact: { select: { name: true, headline: true } } } }),
    loadCompiledRules(),
    prisma.persona.findMany({ where: { active: true }, select: { id: true, code: true, label: true } }),
  ]);
  const companies = mine.map((p) => p.company);
  const existingKeys = new Set(existing.map((a) => contactKey(a.contact.name, a.contact.headline)));
  const byCode = new Map(personas.map((p) => [p.code, p]));
  const seen = new Set<string>();
  const blockCache = new Map<string, string | null>();

  const rows: ImportPreviewRow[] = [];
  for (const p of parsed) {
    const key = contactKey(p.name, p.headline);
    const duplicate = existingKeys.has(key) || seen.has(key);
    seen.add(key);
    const noDate = !!fromDate && !p.connectedAt;
    const filtered = !!fromDate && !!p.connectedAt && p.connectedAt < fromDate;

    const guess = companyFromHeadline(p.headline);
    const matched = matchCompany(p.headline, companies) ?? (guess ? companies.find((c) => c.nameKey === companyNameKey(guess.name)) ?? null : null);
    let blockedNote: string | null = null;
    if (matched) {
      if (!blockCache.has(matched.id)) {
        const b = await getBlockStatus(matched.id, memberId, now);
        blockCache.set(matched.id, b.blocked ? (b.kind === "manual" ? `Bloqueada · ${b.reason.toLowerCase()}` : `Bloqueada · ${b.by} trabalha nela`) : null);
      }
      blockedNote = blockCache.get(matched.id) ?? null;
    }
    const jobTitle = jobTitleFromHeadline(p.headline);
    const persona = byCode.get(suggestPersona(jobTitle, p.headline, rules)) ?? null;
    const status: ImportStatus = duplicate ? "duplicate" : noDate ? "noDate" : filtered ? "filtered" : blockedNote ? "blocked" : "new";
    rows.push({
      key, name: p.name, headline: p.headline, connectedAt: p.connectedAt, jobTitle, status,
      company: matched ? { id: matched.id, name: matched.name } : null,
      companyGuess: matched ? null : guess?.name ?? null,
      blockedNote, persona: persona ? { id: persona.id, label: persona.label } : null,
    });
  }
  return rows;
}
