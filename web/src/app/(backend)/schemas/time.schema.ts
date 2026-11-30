import { z } from "zod";

/** "YYYY-MM-DD" → Date at UTC midnight (Postgres `date` columns). */
export const dateOnlySchema = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, "Data deve estar no formato AAAA-MM-DD")
  .transform((s) => new Date(`${s}T00:00:00.000Z`))
  .refine((d) => !Number.isNaN(d.getTime()), "Data inválida");

const endsAfterStart = (v: { startsOn?: Date; endsOn?: Date | null }) =>
  !v.startsOn || !v.endsOn || v.endsOn >= v.startsOn;
const endsAfterStartIssue = { message: "A data final deve ser igual ou posterior à inicial", path: ["endsOn"] };

const target = z.number().int().min(0, "Meta não pode ser negativa").nullable();

// ---------- Cycles (B20) ----------
export const createCycleSchema = z
  .object({
    code: z.string().trim().min(1, "Código obrigatório").max(40),
    name: z.string().trim().min(1, "Nome obrigatório").max(120),
    kind: z.enum(["CYCLE", "HACKATHON"]),
    startsOn: dateOnlySchema,
    endsOn: dateOnlySchema.nullable().optional(),
    notes: z.string().trim().max(2000).nullable().optional(),
  })
  .strict()
  .refine(endsAfterStart, endsAfterStartIssue);

export const updateCycleSchema = z
  .object({
    code: z.string().trim().min(1).max(40),
    name: z.string().trim().min(1).max(120),
    kind: z.enum(["CYCLE", "HACKATHON"]),
    startsOn: dateOnlySchema,
    endsOn: dateOnlySchema.nullable(),
    notes: z.string().trim().max(2000).nullable(),
  })
  .partial()
  .strict()
  .refine((v) => Object.keys(v).length > 0, "Nada para atualizar")
  .refine(endsAfterStart, endsAfterStartIssue);

// ---------- Weeks (B20–B22) ----------
export const createWeekSchema = z
  .object({
    number: z.number().int().positive().optional(), // default: next number in the cycle
    startsOn: dateOnlySchema,
    endsOn: dateOnlySchema,
    meetingOn: dateOnlySchema.nullable().optional(),
    companyTarget: target.optional(),
    atTarget: target.optional(),
  })
  .strict()
  .refine(endsAfterStart, endsAfterStartIssue);

export const updateWeekSchema = z
  .object({
    startsOn: dateOnlySchema,
    endsOn: dateOnlySchema,
    meetingOn: dateOnlySchema.nullable(),
    companyTarget: target,
    atTarget: target,
  })
  .partial()
  .strict()
  .refine((v) => Object.keys(v).length > 0, "Nada para atualizar")
  .refine(endsAfterStart, endsAfterStartIssue);

// ---------- Holidays (business days for the cadence) ----------
export const createHolidaySchema = z
  .object({
    date: dateOnlySchema,
    name: z.string().trim().min(1, "Nome obrigatório").max(120),
  })
  .strict();

export type CreateCycleInput = z.infer<typeof createCycleSchema>;
export type UpdateCycleInput = z.infer<typeof updateCycleSchema>;
export type CreateWeekInput = z.infer<typeof createWeekSchema>;
export type UpdateWeekInput = z.infer<typeof updateWeekSchema>;
export type CreateHolidayInput = z.infer<typeof createHolidaySchema>;
