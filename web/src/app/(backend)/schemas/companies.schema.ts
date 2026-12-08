import { z } from "zod";

const gender = z.enum(["MASCULINO", "FEMININO", "SEM_ARTIGO"]);

/** "Cadastrar em lote": the pasted text, classified before saving. */
export const previewCompaniesSchema = z.object({ text: z.string().max(20_000) }).strict();

/** One sector/subsector/size/article/week for the whole batch (prototype). */
export const registerCompaniesSchema = z
  .object({
    names: z.array(z.string().trim().min(1).max(160)).min(1).max(200),
    sectorId: z.string().uuid(),
    subsectorId: z.string().uuid().nullable().optional(),
    sizeId: z.string().uuid().nullable().optional(),
    gender: gender.default("SEM_ARTIGO"),
    weekId: z.string().uuid(), // the week the hunter prospected them (not always the current one)
  })
  .strict();

export const updateCompanySchema = z
  .object({
    name: z.string().trim().min(1).max(160),
    sectorId: z.string().uuid(),
    subsectorId: z.string().uuid().nullable(),
    sizeId: z.string().uuid().nullable(),
    gender,
  })
  .partial()
  .strict()
  .refine((v) => Object.keys(v).length > 0, "Nada para atualizar");

/** Move prospections to another week (the hunter fixes where they were registered). */
export const moveProspectionsSchema = z.object({ ids: z.array(z.string().uuid()).min(1).max(200), weekId: z.string().uuid() }).strict();

export const listCompaniesQuery = z.object({
  weekId: z.string().uuid().optional(),
  memberId: z.string().uuid().optional(), // leadership only; default = the caller
});

export type RegisterCompaniesInput = z.infer<typeof registerCompaniesSchema>;
export type MoveProspectionsInput = z.infer<typeof moveProspectionsSchema>;
export type UpdateCompanyInput = z.infer<typeof updateCompanySchema>;
export type ListCompaniesQuery = z.infer<typeof listCompaniesQuery>;
