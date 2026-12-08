import { foldText } from "./persona";

// B5a: a company is identified by its normalized name: no accents or case, no corporate
// suffixes (Ltda, S.A., ME…), no punctuation or extra spaces. "Hospital Santa Aurora Ltda." and
// "hospital santa aurora" are the same company.

// longest first, so "e cia" is removed before "cia"
const SUFFIXES = ["ltda", "limitada", "sa", "s a", "me", "mei", "epp", "eireli", "ss", "s s", "cia", "e cia", "and cia", "inc", "llc", "ltd"]
  .sort((a, b) => b.length - a.length);

/** Normalized key for `company.nameKey` (unique). */
export function companyNameKey(name: string): string {
  let s = foldText(name)
    .replace(/&/g, " e ")
    .replace(/[^a-z0-9]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();
  // drop trailing suffixes, repeatedly ("acme industria e cia ltda" → "acme industria")
  let changed = true;
  while (changed && s) {
    changed = false;
    const suf = SUFFIXES.find((x) => s.endsWith(` ${x}`));
    if (suf) { s = s.slice(0, -suf.length - 1).trim(); changed = true; }
  }
  return s;
}

/** Display name: trimmed, single spaces (the original spelling is kept otherwise). */
export function cleanCompanyName(name: string): string {
  return name.trim().replace(/\s+/g, " ");
}

/** Names pasted one per line (or separated by ;), without blanks or repeats (old `parseCompanyLines`). */
export function parseCompanyLines(text: string): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const raw of text.split(/[\n;]/)) {
    const name = cleanCompanyName(raw);
    const key = companyNameKey(name);
    if (!key || seen.has(key)) continue;
    seen.add(key);
    out.push(name);
  }
  return out;
}

/** Words that identify a name (more than 3 letters), used for the "parecida com" hint. */
export const significantWords = (key: string) => key.split(" ").filter((w) => w.length > 3);

/**
 * B5a "similar name" hint (prototype rule): a known company shares at least two significant words,
 * or the new name has a single significant word contained in it. Exact matches are not "similar".
 */
export function similarCompany<C extends { nameKey: string }>(key: string, known: readonly C[]): C | null {
  const words = significantWords(key);
  if (!words.length) return null;
  return known.find((k) => k.nameKey !== key && (
    words.filter((w) => k.nameKey.includes(w)).length >= 2 || (words.length === 1 && k.nameKey.includes(words[0]))
  )) ?? null;
}

/**
 * Registered company named in a text (LinkedIn headline), as whole words; the longest name wins
 * (old `matchCompany`). Used by the LinkedIn import to suggest the company.
 */
export function matchCompany<C extends { nameKey: string }>(text: string, companies: readonly C[]): C | null {
  const hay = ` ${companyNameKey(text)} `;
  if (!hay.trim()) return null;
  let best: C | null = null;
  for (const co of companies) {
    if (co.nameKey.length < 2 || (best && co.nameKey.length <= best.nameKey.length)) continue;
    if (hay.includes(` ${co.nameKey} `)) best = co;
  }
  return best;
}
