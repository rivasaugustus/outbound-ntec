import prisma from "@/backend/services/db";
import { getBlockStatus } from "@/backend/services/company-blocks";
import { getCurrentPeriod } from "@/backend/services/cycles";
import { loadCompiledRules } from "@/backend/services/personas";
import { companyFromHeadline } from "@/lib/outbound/company-from-headline";
import { companyNameKey, matchCompany } from "@/lib/outbound/company-name";
import { contactKey, jobTitleFromHeadline, parseLinkedInConnections } from "@/lib/outbound/linkedin";
import { suggestPersona } from "@/lib/outbound/persona";
import { todayInTimezone } from "@/lib/outbound/dates";

// Import preview (old buildImportRows): which pasted connections are new, already imported, out of
// the date filter or without a date (still importable: the filter can't judge them); the company suggested from the hunter's own companies (else a
// name guessed from the headline, shown as a hint); the persona suggested by the rules (B14); and
// the lot of the suggested company (the week it was prospected): contacts imported in week n are, as
// a rule, the lot of week n-1 (user decision 2026-12-08), so any other lot is flagged, never blocked.

export type ImportStatus = "new" | "duplicate" | "filtered" | "noDate" | "blocked";
export type ImportPreviewRow = {
  key: string; name: string; headline: string; connectedAt: string | null; jobTitle: string; status: ImportStatus;
  company: { id: string; name: string } | null; companyGuess: string | null; blockedNote: string | null;
  persona: { id: string; label: string } | null;
  /** the suggested company's lot; `expected` = it is week n-1 of the current week */
  lot: { number: number; expected: boolean } | null;
};

export async function previewImport(text: string, fromDate: string | null, memberId: string, cycleId: string | null = null, now = new Date()): Promise<ImportPreviewRow[]> {
  const parsed = parseLinkedInConnections(text, now);
  if (!parsed.length) return [];
  const [mine, existing, rules, personas, current] = await Promise.all([
    // the latest prospection of each of the hunter's companies (the one an import links to)
    prisma.companyProspection.findMany({
      where: { memberId }, distinct: ["companyId"], orderBy: [{ prospectedOn: "desc" }, { lastActivityAt: "desc" }],
      select: { company: { select: { id: true, name: true, nameKey: true } }, week: { select: { number: true, cycleId: true } } },
    }),
    prisma.approach.findMany({ where: { memberId }, select: { contact: { select: { name: true, headline: true } } } }),
    loadCompiledRules(),
    prisma.persona.findMany({ where: { active: true }, select: { id: true, code: true, label: true } }),
    getCurrentPeriod(cycleId, todayInTimezone(undefined, now)),
  ]);
  const companies = mine.map((p) => p.company);
  const lotOf = new Map(mine.map((p) => [p.company.id, p.week]));
  const lot = (companyId: string) => {
    const w = lotOf.get(companyId);
    if (!w) return null;
    const cw = current.week && current.cycle ? { number: current.week.number, cycleId: current.cycle.id } : null;
    return { number: w.number, expected: !!cw && w.cycleId === cw.cycleId && w.number === cw.number - 1 };
  };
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
    // noDate is a warning, not an exclusion: it only wins over "new"
    const status: ImportStatus = duplicate ? "duplicate" : filtered ? "filtered" : blockedNote ? "blocked" : noDate ? "noDate" : "new";
    rows.push({
      key, name: p.name, headline: p.headline, connectedAt: p.connectedAt, jobTitle, status,
      company: matched ? { id: matched.id, name: matched.name } : null,
      companyGuess: matched ? null : guess?.name ?? null,
      blockedNote, persona: persona ? { id: persona.id, label: persona.label } : null,
      lot: matched ? lot(matched.id) : null,
    });
  }
  return rows;
}
