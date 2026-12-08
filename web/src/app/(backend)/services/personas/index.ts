import prisma from "@/backend/services/db";
import type { ReplacePersonaRulesInput, UpdatePersonaInput } from "@/backend/schemas";
import { ApiError, conflict, notFound } from "@/utils/api/server/apiError";
import { compileRules, matchPersona, type CompiledRules } from "@/lib/outbound/persona";

// B14: persona suggested from the job title (then headline) by ordered regex rules; fallback = the
// default persona. The hunter can correct it; analysis uses the corrected one.

export async function listPersonas() {
  return prisma.persona.findMany({
    orderBy: [{ sort: "asc" }, { label: "asc" }],
    include: { rules: { orderBy: { priority: "asc" }, select: { id: true, pattern: true, priority: true } } },
  });
}

export async function updatePersona(id: string, data: UpdatePersonaInput) {
  const persona = await prisma.persona.findUnique({ where: { id }, select: { isDefault: true } });
  if (!persona) throw notFound("Persona");
  if (data.active === false && (persona.isDefault || data.isDefault)) throw conflict("A persona padrão não pode ser desativada");
  if (!data.isDefault) return prisma.persona.update({ where: { id }, data });
  // exactly one default
  const [, updated] = await prisma.$transaction([
    prisma.persona.updateMany({ where: { isDefault: true, id: { not: id } }, data: { isDefault: false } }),
    prisma.persona.update({ where: { id }, data: { ...data, active: data.active ?? true } }),
  ]);
  return updated;
}

/** Saves the whole ordered rule list in one transaction (new rules apply to the next imports). */
export async function replacePersonaRules({ rules }: ReplacePersonaRulesInput) {
  const ids = [...new Set(rules.map((r) => r.personaId))];
  const found = await prisma.persona.count({ where: { id: { in: ids } } });
  if (found !== ids.length) throw new ApiError(400, "Regra aponta para uma persona que não existe");
  await prisma.$transaction([
    prisma.personaRule.deleteMany({}),
    prisma.personaRule.createMany({ data: rules }),
  ]);
  return listPersonas();
}

/** Active rules compiled for matching (also used by the LinkedIn import in A2). */
export async function loadCompiledRules(): Promise<CompiledRules & { labels: Map<string, string> }> {
  const personas = await prisma.persona.findMany({
    where: { active: true },
    select: { code: true, label: true, isDefault: true, rules: { select: { pattern: true, priority: true } } },
  });
  const def = personas.find((p) => p.isDefault);
  if (!def) throw conflict("Nenhuma persona padrão ativa: defina uma em Personas");
  const rules = personas.flatMap((p) => p.rules.map((r) => ({ personaCode: p.code, pattern: r.pattern, priority: r.priority })));
  return { ...compileRules(rules, def.code), labels: new Map(personas.map((p) => [p.code, p.label])) };
}

/** "Testar a sugestão": which persona, and whether it came from the title, the headline or the default. */
export async function suggestPersonaFor(jobTitle: string, headline?: string | null) {
  const compiled = await loadCompiledRules();
  const byTitle = matchPersona(jobTitle, compiled);
  const byHeadline = byTitle ? null : matchPersona(headline, compiled);
  const code = byTitle ?? byHeadline ?? compiled.defaultCode;
  const source = byTitle ? "jobTitle" : byHeadline ? "headline" : "default";
  return { code, label: compiled.labels.get(code) ?? code, source };
}
