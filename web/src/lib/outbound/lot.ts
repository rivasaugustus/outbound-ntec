// Lote (user decision 2026-12-08): the hunter prospects companies in one week and imports their
// contacts in the next one, so the contacts imported in week n are, as a rule, the lot of week n-1.
// The rule isn't forced: a contact's lot is the week its company was REALLY prospected
// (company_prospection.weekId; when null, the week of the contact's cycle that contains prospectedOn).
// A contact without a company has no lot.

export type LotSource = {
  cycleId: string;
  companyProspection: { weekId: string | null; prospectedOn: Date } | null;
};
export type LotWeekSpan = { id: string; cycleId: string; startsOn: Date; endsOn: Date };

/** The lot week of an approach. `weeks` = the weeks that may hold a prospection without weekId. */
export function lotWeekId(a: LotSource, weeks: readonly LotWeekSpan[]): string | null {
  const p = a.companyProspection;
  if (!p) return null;
  if (p.weekId) return p.weekId;
  const day = p.prospectedOn.getTime();
  return weeks.find((w) => w.cycleId === a.cycleId && w.startsOn.getTime() <= day && day <= w.endsOn.getTime())?.id ?? null;
}

/** The value seen most often (ties: the first one met); null when empty. */
export function mostFrequent<T>(items: readonly { key: T; n: number }[]): T | null {
  const by = new Map<T, number>();
  for (const i of items) by.set(i.key, (by.get(i.key) ?? 0) + i.n);
  let best: T | null = null, max = 0;
  for (const [k, n] of by) if (n > max) { best = k; max = n; }
  return best;
}
