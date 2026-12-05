import { z } from "zod";

const ymd = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Data no formato AAAA-MM-DD");
const uuid = z.string().uuid();

/** "Registrar resposta" (B12). `originStep` 0 = before the first touch; else a step sent in this round. */
export const createResponseSchema = z.object({
  approachId: uuid,
  kind: z.enum(["POSITIVE", "NEGATIVE"]),
  respondedOn: ymd,
  originStep: z.number().int().min(0),
}).strict();

/** "Retomar depois" (B13): the contact leaves the cadence queue and comes back on `resumeOn`. */
export const createResumptionSchema = z.object({
  approachId: uuid,
  resumeOn: ymd,
  reason: z.string().trim().max(300, "O motivo tem no máximo 300 caracteres").transform((v) => v || null).nullable().optional(),
}).strict();

/** Retomadas actions: move the date, restart the cadence (next round), close the approach, or undo the close. */
export const resumptionActionSchema = z.discriminatedUnion("action", [
  z.object({ action: z.literal("reschedule"), resumeOn: ymd }).strict(),
  z.object({ action: z.literal("restart") }).strict(),
  z.object({ action: z.literal("close") }).strict(),
  // "Desfazer" a close, same day
  z.object({ action: z.literal("reopen") }).strict(),
]);

/** Follow-up tasks of the conversation funnel (B12). */
export const createFollowUpSchema = z.object({
  approachId: uuid,
  title: z.string().trim().min(1, "Escreva a tarefa").max(200),
  dueOn: ymd,
}).strict();
export const updateFollowUpSchema = z.object({
  title: z.string().trim().min(1, "Escreva a tarefa").max(200).optional(),
  dueOn: ymd.optional(),
  done: z.boolean().optional(),
}).strict().refine((v) => Object.keys(v).length > 0, "Nada para alterar");
export const followUpsQuery = z.object({ approachId: uuid.optional() });

export type CreateResponseInput = z.infer<typeof createResponseSchema>;
export type CreateResumptionInput = z.infer<typeof createResumptionSchema>;
export type ResumptionAction = z.infer<typeof resumptionActionSchema>;
export type CreateFollowUpInput = z.infer<typeof createFollowUpSchema>;
export type UpdateFollowUpInput = z.infer<typeof updateFollowUpSchema>;
