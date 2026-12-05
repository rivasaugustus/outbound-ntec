import { z } from "zod";

const ymd = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Data no formato AAAA-MM-DD");

/** Envios de hoje: the queue on `date` (default today); a past day returns its history, a future day a forecast. */
export const queueQuery = z.object({ date: ymd.optional() });

/** "Marcar como enviado": the approach's next touch. `step` must be that next step (409 otherwise). */
export const markSentSchema = z.object({ approachId: z.string().uuid(), step: z.number().int().min(1) }).strict();

/** Bulk "Marcar LinkedIn 1 como enviado hoje" (Contatos): only approaches whose next touch is the first step. */
export const bulkFirstTouchSchema = z.object({ approachIds: z.array(z.string().uuid()).min(1).max(1000) }).strict();

export type QueueQuery = z.infer<typeof queueQuery>;
export type MarkSentInput = z.infer<typeof markSentSchema>;
