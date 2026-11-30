// Which message text a contact gets for a cadence step (B8): one cadence structure; sector,
// persona and A/B variant change only the text. Inheritance, most specific first (the old app's
// order, confirmed by the user 2026-11-30; the A/B variant sits above everything):
//   variant › subsector+persona › subsector › sector+persona › sector › persona › default.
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
  const sectorLevel = !t.sectorId ? 0 : t.sectorId === c.subsectorId ? 2 : 1;
  return (t.experimentVariantId ? 100 : 0) + sectorLevel * 2 + (t.personaId ? 1 : 0);
}

/** Where the winning text comes from (its most specific key), for "vem de: …". */
export function originOf(t: TemplateKeys, c: ContactKeys): TemplateOrigin {
  if (t.experimentVariantId) return "variant";
  if (t.sectorId) return t.sectorId === c.subsectorId ? "subsector" : "sector";
  if (t.personaId) return "persona";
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
