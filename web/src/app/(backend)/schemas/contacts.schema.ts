import { z } from "zod";

const status = z.enum(["WAITING", "IN_CADENCE", "CONVERSATION", "AT_BOOKED", "DONE", "DISCARDED"]);

/** Contatos list filters (query string). One row per approach (contact × hunter × cycle). */
export const listContactsQuery = z.object({
  q: z.string().trim().max(120).optional(),
  status: status.optional(),
  response: z.enum(["POSITIVE", "NEGATIVE", "NONE"]).optional(),
  pending: z.enum(["company", "jobTitle", "phone"]).optional(),
  weekId: z.string().uuid().optional(),
  memberId: z.string().uuid().optional(), // leadership only
  cycleId: z.string().uuid().optional(),  // default: the caller's cycle
  resumption: z.enum(["true"]).optional(),
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(200).default(50),
});

/** "Salvar alterações" in the contact drawer. Setting a company on a "sem empresa" contact starts its cadence. */
export const updateContactSchema = z
  .object({
    name: z.string().trim().min(1).max(160),
    jobTitle: z.string().trim().max(300),
    phone: z.string().trim().max(40).nullable(),
    companyId: z.string().uuid().nullable(),
    personaId: z.string().uuid().nullable(), // null = back to "sugerida"
    noWhatsapp: z.boolean(),
  })
  .partial()
  .strict()
  .refine((v) => Object.keys(v).length > 0, "Nada para atualizar");

export const approachIdsSchema = z.object({ approachIds: z.array(z.string().uuid()).min(1).max(1000) }).strict();

export type ListContactsQuery = z.infer<typeof listContactsQuery>;
export type UpdateContactInput = z.infer<typeof updateContactSchema>;
