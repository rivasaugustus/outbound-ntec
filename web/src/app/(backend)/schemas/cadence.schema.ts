import { z } from "zod";

const channel = z.enum(["LINKEDIN", "WHATSAPP", "EMAIL", "CALL"]);
const optionalId = z.string().uuid().nullable().optional();

// ---------- Cadence structure (B8/B9): one for everyone ----------
const stepSchema = z
  .object({
    step: z.number().int().positive(),
    label: z.string().trim().min(1, "Nome obrigatório").max(60),
    channel,
    offsetBusinessDays: z.number().int().min(0).max(60),
    active: z.boolean().default(true),
  })
  .strict();

/** "Salvar cadência": the whole list, in order. Existing steps stay (deactivate, don't remove); new ones are appended. */
export const saveCadenceSchema = z
  .object({ steps: z.array(stepSchema).min(1).max(20) })
  .strict()
  .refine((v) => v.steps.every((s, i) => s.step === i + 1), "Os passos precisam estar numerados 1, 2, 3… em ordem")
  .refine((v) => v.steps.some((s) => s.active), "A cadência precisa de pelo menos um passo ativo");

// ---------- Message templates: editing creates a new version ----------
const combination = { step: z.number().int().positive(), sectorId: optionalId, personaId: optionalId, experimentVariantId: optionalId };

export const saveTemplateSchema = z
  .object({ ...combination, body: z.string().trim().min(1, "Texto obrigatório").max(4000) })
  .strict();

const qId = z.string().uuid().optional();
const qNullableId = z.union([z.literal("null"), z.string().uuid()]).optional(); // "null" = the default (no sector/persona/variant)

/** List filters (query string). Without `all=true`, only active texts. */
export const listTemplatesQuery = z.object({
  step: z.coerce.number().int().positive().optional(),
  sectorId: qNullableId,
  personaId: qNullableId,
  experimentVariantId: qNullableId,
  all: z.enum(["true", "false"]).optional(),
});

/** One combination's version history. */
export const templateHistoryQuery = z.object({
  step: z.coerce.number().int().positive(),
  sectorId: qId,
  personaId: qId,
  experimentVariantId: qId,
});

/** "Modelos de mensagem": which text each step uses for a sector/subsector/persona(/variant). */
export const resolveTemplatesQuery = z.object({
  sectorId: qId,
  subsectorId: qId,
  personaId: qId,
  experimentVariantId: qId,
});

export type SaveCadenceInput = z.infer<typeof saveCadenceSchema>;
export type SaveTemplateInput = z.infer<typeof saveTemplateSchema>;
export type ListTemplatesQuery = z.infer<typeof listTemplatesQuery>;
export type TemplateHistoryQuery = z.infer<typeof templateHistoryQuery>;
export type ResolveTemplatesQuery = z.infer<typeof resolveTemplatesQuery>;
