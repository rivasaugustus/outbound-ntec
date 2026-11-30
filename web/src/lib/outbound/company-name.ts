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
