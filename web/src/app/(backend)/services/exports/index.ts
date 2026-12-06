import prisma from "@/backend/services/db";
import { getCompetition } from "@/backend/services/metrics";
import { contactsRows, cycleRankingRows, toCsv, weeklyRankingRows, type ExportApproach } from "@/lib/outbound/export-csv";

// CSV exports (A5c, backup B25): every approach with its contact, touches, reply and AT; and the
// Competição ranking (cycle sum or per week).

const PAGE = 2000;

/** Every approach of every cycle, oldest first (read in pages so a big base doesn't load at once). */
export async function contactsCsv() {
  const steps = await prisma.cadenceStep.findMany({ orderBy: { step: "asc" }, select: { step: true, label: true } });
  const rows: ExportApproach[] = [];
  for (let skip = 0; ; skip += PAGE) {
    const page = await prisma.approach.findMany({
      orderBy: [{ importedAt: "asc" }, { id: "asc" }], skip, take: PAGE,
      select: {
        status: true, currentRound: true, connectedOn: true, cadenceStartOn: true, importedAt: true, closedAt: true, closeReason: true,
        cycle: { select: { code: true } }, member: { select: { displayName: true } },
        contact: {
          select: {
            name: true, jobTitle: true, headline: true, phone: true, linkedinUrl: true,
            persona: { select: { label: true } }, personaSuggested: { select: { label: true } },
            company: { select: { name: true, sector: { select: { name: true } }, subsector: { select: { name: true } } } },
          },
        },
        touches: { select: { round: true, step: true, sentOn: true, skipped: true, isLate: true } },
        responses: { orderBy: { round: "desc" }, take: 1, select: { kind: true, respondedOn: true, originStep: true } },
        ats: { orderBy: { bookedAt: "desc" }, take: 1, select: { status: true, scheduledCurrent: true } },
      },
    });
    for (const a of page) {
      const c = a.contact;
      rows.push({
        cycle: a.cycle.code, hunter: a.member.displayName, status: a.status, currentRound: a.currentRound, connectedOn: a.connectedOn, cadenceStartOn: a.cadenceStartOn,
        importedAt: a.importedAt, closedAt: a.closedAt, closeReason: a.closeReason,
        contact: {
          name: c.name, jobTitle: c.jobTitle, headline: c.headline, phone: c.phone, linkedinUrl: c.linkedinUrl,
          persona: c.persona?.label ?? c.personaSuggested?.label ?? null,
          company: c.company?.name ?? null, sector: c.company?.sector.name ?? null, subsector: c.company?.subsector?.name ?? null,
        },
        touches: a.touches, response: a.responses[0] ?? null, at: a.ats[0] ?? null,
      });
    }
    if (page.length < PAGE) break;
  }
  return toCsv(contactsRows(rows, steps));
}

/** Competição of a cycle (default: the current one): `ciclo` = sum of the weekly Notas, `semanas` = each week's ranking. */
export async function rankingCsv(view: "ciclo" | "semanas", cycleId?: string) {
  const c = await getCompetition({ cycleId });
  const code = c.cycle?.code ?? "";
  return toCsv(view === "ciclo" ? cycleRankingRows(code, c.ranking) : weeklyRankingRows(code, c.weeks));
}
