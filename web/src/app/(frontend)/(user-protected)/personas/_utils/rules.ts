import { compileRules, matchPersona } from "@/lib/outbound/persona";

// Draft rules in the editor (ordered = priority) and the client-side "Testar a sugestão".

export type DraftRule = { key: string; personaId: string; pattern: string };
type P = { id: string; code: string; label: string; isDefault: boolean; active: boolean; rules: { pattern: string; priority: number }[] };

export function draftsFrom(personas: P[]): DraftRule[] {
  return personas
    .flatMap((p) => p.rules.map((r) => ({ priority: r.priority, rule: { key: `${p.id}:${r.priority}:${r.pattern}`, personaId: p.id, pattern: r.pattern } })))
    .sort((a, b) => a.priority - b.priority)
    .map((x) => x.rule);
}

export const isValidRegex = (p: string) => { try { new RegExp(p); return p.trim() !== ""; } catch { return false; } };

/** Payload for PUT /api/personas/rules: priority = position (1, 2, 3…). */
export const toPayload = (rules: DraftRule[]) => rules.map((r, i) => ({ personaId: r.personaId, pattern: r.pattern, priority: i + 1 }));

/** Which persona the drafts suggest for a job title, and which rule (1-based) matched. */
export function testDrafts(text: string, rules: DraftRule[], personas: P[]): { label: string; rule: number | null } | null {
  const byId = new Map(personas.map((p) => [p.id, p]));
  const def = personas.find((p) => p.isDefault && p.active);
  if (!def) return null;
  const valid = rules.map((r, i) => ({ ...r, i })).filter((r) => isValidRegex(r.pattern) && byId.get(r.personaId)?.active);
  for (const r of valid) {
    const one = compileRules([{ personaCode: r.personaId, pattern: r.pattern, priority: 0 }], def.id);
    if (matchPersona(text, one)) return { label: byId.get(r.personaId)!.label, rule: r.i + 1 };
  }
  return { label: def.label, rule: null };
}
