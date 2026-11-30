import { z } from "zod";

const ymd = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Data deve estar no formato AAAA-MM-DD");

/** "Ler conexões": the pasted page + optional minimum connection date. */
export const previewImportSchema = z
  .object({ text: z.string().min(1, "Cole o conteúdo da página de conexões").max(500_000), fromDate: ymd.nullable().optional() })
  .strict();

/** "Importar N novos contatos": the rows the hunter kept, with their (possibly edited) company and persona. */
export const commitImportSchema = z
  .object({
    rows: z.array(z.object({
      name: z.string().trim().min(1).max(160),
      headline: z.string().max(500).default(""),
      jobTitle: z.string().max(300).default(""),
      connectedAt: ymd.nullable(),
      companyId: z.string().uuid().nullable(),
      personaId: z.string().uuid().nullable(), // null = keep the suggested one
    }).strict()).min(1).max(500),
  })
  .strict();

export type CommitImportInput = z.infer<typeof commitImportSchema>;
