import { z } from "zod";

const name = z.string().trim().min(1, "Nome obrigatório").max(80);
const sort = z.number().int().min(0).max(10_000);
const nothingToUpdate = (v: object) => Object.keys(v).length > 0;

// ---------- Sectors: two levels (sector › subsector), B19 / §6 ----------
export const createSectorSchema = z.object({ name, parentId: z.string().uuid().nullable().optional(), sort: sort.optional() }).strict();
export const updateSectorSchema = z
  .object({ name, sort, active: z.boolean(), pain: z.string().trim().max(500).transform((v) => v || null).nullable() })
  .partial().strict().refine(nothingToUpdate, "Nada para atualizar");

// ---------- Company sizes ----------
export const createCompanySizeSchema = z
  .object({ code: z.string().trim().toLowerCase().regex(/^[a-z0-9_-]{1,40}$/, "Código: letras minúsculas, números, _ ou -"), label: name, sort: sort.optional() })
  .strict();
export const updateCompanySizeSchema = z
  .object({ label: name, sort, active: z.boolean() })
  .partial().strict().refine(nothingToUpdate, "Nada para atualizar");

// ---------- Personas (B14: suggested from the job title, hunter can correct) ----------
export const updatePersonaSchema = z
  .object({ label: name, sort, active: z.boolean(), isDefault: z.literal(true) })
  .partial().strict().refine(nothingToUpdate, "Nada para atualizar");

const validRegex = (p: string) => { try { new RegExp(p); return true; } catch { return false; } };

/** Replaces every rule at once (the screen edits the whole ordered list and saves). */
export const replacePersonaRulesSchema = z
  .object({
    rules: z
      .array(z.object({
        personaId: z.string().uuid(),
        pattern: z.string().min(1, "Regra vazia").max(500).refine(validRegex, "Expressão regular inválida"),
        priority: z.number().int().min(0).max(10_000),
      }).strict())
      .max(200),
  })
  .strict()
  .refine((v) => new Set(v.rules.map((r) => r.priority)).size === v.rules.length, "Duas regras com a mesma prioridade");

/** "Testar a sugestão": job title and/or headline. */
export const suggestPersonaSchema = z
  .object({ jobTitle: z.string().max(300).default(""), headline: z.string().max(300).nullable().optional() })
  .strict();

export type CreateSectorInput = z.infer<typeof createSectorSchema>;
export type UpdateSectorInput = z.infer<typeof updateSectorSchema>;
export type CreateCompanySizeInput = z.infer<typeof createCompanySizeSchema>;
export type UpdateCompanySizeInput = z.infer<typeof updateCompanySizeSchema>;
export type UpdatePersonaInput = z.infer<typeof updatePersonaSchema>;
export type ReplacePersonaRulesInput = z.infer<typeof replacePersonaRulesSchema>;
