import { z } from "zod";
import { dateOnlySchema } from "./time.schema";

/** Manual block (B5/P1): by company name; a company not registered yet also needs its sector. */
export const createCompanyBlockSchema = z
  .object({
    companyName: z.string().trim().min(1, "Nome da empresa obrigatório").max(160),
    sectorId: z.string().uuid().optional(),
    reason: z.string().trim().min(1, "Motivo obrigatório").max(200), // "Já é cliente", "Card aberto no Pipedrive"…
    until: dateOnlySchema.nullable().optional(), // null/absent = sem prazo
  })
  .strict();

export type CreateCompanyBlockInput = z.infer<typeof createCompanyBlockSchema>;
