// Which message text a contact gets for a cadence step (B8): one cadence structure; sector,
// persona and A/B variant change only the text. Inheritance, most specific first:
//   A/B variant › persona › subsector › sector › default.
// A template applies when every key it sets matches the contact; the most specific one wins.

export type TemplateKeys = { sectorId: string | null; personaId: string | null; experimentVariantId: string | null };
export type ContactKeys = { sectorId: string | null; subsectorId: string | null; personaId: string | null; experimentVariantId: string | null };
export type TemplateOrigin = "variant" | "persona" | "subsector" | "sector" | "default";

function applies(t: TemplateKeys, c: ContactKeys): boolean {
  if (t.experimentVariantId && t.experimentVariantId !== c.experimentVariantId) return false;
  if (t.personaId && t.personaId !== c.personaId) return false;
  if (t.sectorId && t.sectorId !== c.sectorId && t.sectorId !== c.subsectorId) return false;
  return true;
}

/** Bigger = more specific, following the inheritance order above. */
function specificity(t: TemplateKeys, c: ContactKeys): number {
  let score = 0;
  if (t.experimentVariantId) score += 8;
  if (t.personaId) score += 4;
  if (t.sectorId && t.sectorId === c.subsectorId) score += 2;
  else if (t.sectorId) score += 1;
  return score;
}

/** Where the winning text comes from (its most specific key), for "vem de: …". */
export function originOf(t: TemplateKeys, c: ContactKeys): TemplateOrigin {
  if (t.experimentVariantId) return "variant";
  if (t.personaId) return "persona";
  if (t.sectorId) return t.sectorId === c.subsectorId ? "subsector" : "sector";
  return "default";
}

/** Active template for one step, or null when even the default text is missing. */
export function resolveTemplate<T extends TemplateKeys>(templates: T[], contact: ContactKeys): T | null {
  let best: T | null = null;
  let bestScore = -1;
  for (const t of templates) {
    if (!applies(t, contact)) continue;
    const s = specificity(t, contact);
    if (s > bestScore) { best = t; bestScore = s; }
  }
  return best;
}

const CHANNEL_PREFIX: Record<string, string> = { LINKEDIN: "IN", WHATSAPP: "WT", CALL: "CL", EMAIL: "EM" };

/** Code for a new text combination, in the old app's style: IN01, WT02… plus a short suffix. */
export function newTemplateCode(channel: string, step: number, suffix: string): string {
  return `${CHANNEL_PREFIX[channel] ?? "TX"}${String(step).padStart(2, "0")}-${suffix}`;
}
