// Sugestão de persona pelo cargo/headline (B14). Regras vêm do banco (persona + persona_rule).
// Substitui o par TS/SQL do app antigo (match_persona/suggest_persona): agora só existe esta versão.

export type PersonaRuleInput = { personaCode: string; pattern: string; priority: number };
export type CompiledRules = { rules: { personaCode: string; re: RegExp }[]; defaultCode: string };

/** Texto comparável: sem acento (inclusive acento solto/decomposto) e minúsculo. */
export function foldText(s: string | null | undefined): string {
  return (s ?? "").normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();
}

export function compileRules(rules: PersonaRuleInput[], defaultCode: string): CompiledRules {
  return {
    defaultCode,
    rules: [...rules]
      .sort((a, b) => a.priority - b.priority)
      .map((r) => ({ personaCode: r.personaCode, re: new RegExp(r.pattern) })),
  };
}

/** Persona que o texto indica, ou null quando nenhuma regra casa. */
export function matchPersona(text: string | null | undefined, compiled: CompiledRules): string | null {
  const t = foldText(text);
  if (!t.trim()) return null;
  return compiled.rules.find((r) => r.re.test(t))?.personaCode ?? null;
}

/** O cargo decide; sem pista no cargo, o headline; senão a persona padrão. */
export function suggestPersona(jobTitle: string, headline: string | null | undefined, compiled: CompiledRules): string {
  return matchPersona(jobTitle, compiled) ?? matchPersona(headline, compiled) ?? compiled.defaultCode;
}
