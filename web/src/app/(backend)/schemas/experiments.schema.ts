import { z } from "zod";

// Testes A/B (A5d, B15): the LO creates a test over weeks of one cycle with variants A and B; each
// variant's hunters go through the allocation of each week of the test.

const id = z.string().uuid("ID inválido");
const members = z.array(id).max(30).default([]);

const base = {
  name: z.string().trim().min(1, "Nome obrigatório").max(120),
  description: z.string().trim().max(2000).nullable().optional(),
  startWeekId: id,
  endWeekId: id,
  /** hunters of each variant (by member id); a hunter is in one variant only */
  variants: z.object({ A: members, B: members }).strict().default({ A: [], B: [] }),
};
const oneVariant = (v: { variants?: { A: string[]; B: string[] } }) => !v.variants || !v.variants.A.some((m) => v.variants!.B.includes(m));
const oneVariantIssue = { message: "Um hunter fica em uma variante só", path: ["variants"] };

export const createExperimentSchema = z.object(base).strict().refine(oneVariant, oneVariantIssue);

export const updateExperimentSchema = z.object({
  ...base,
  variants: z.object({ A: members, B: members }).strict(),
  status: z.enum(["PLANNED", "RUNNING", "FINISHED"]),
  conclusion: z.string().trim().max(4000).nullable(),
}).partial().strict()
  .refine((v) => Object.keys(v).length > 0, "Nada para atualizar")
  .refine(oneVariant, oneVariantIssue);

export const listExperimentsQuery = z.object({ cycleId: id.optional() });

export type CreateExperimentInput = z.infer<typeof createExperimentSchema>;
export type UpdateExperimentInput = z.infer<typeof updateExperimentSchema>;
