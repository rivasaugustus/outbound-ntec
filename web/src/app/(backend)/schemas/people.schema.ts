import { z } from "zod";
import { getAllowedEmailDomain, isAllowedEmail } from "@/lib/auth/allowed-domain";

export const roleSchema = z.enum(["HUNTER", "CN", "LO", "GC", "INGRESSANTE"]);
const rolesSchema = z.array(roleSchema).transform((r) => [...new Set(r)]);
const genderSchema = z.enum(["MASCULINO", "FEMININO", "SEM_ARTIGO"]);
const loginSchema = z.string().trim().toLowerCase().regex(/^[a-z0-9._-]{2,40}$/, "Login: 2–40 letras minúsculas, números, ponto, hífen ou _");

// ---------- Members / people (B1: the GC manages people and roles) ----------
export const createMemberSchema = z
  .object({
    email: z
      .string()
      .trim()
      .toLowerCase()
      .email("E-mail inválido")
      .refine((e) => isAllowedEmail(e), { error: () => `Use um e-mail @${getAllowedEmailDomain()}` }),
    displayName: z.string().trim().min(1, "Nome obrigatório").max(120),
    messageName: z.string().trim().max(60).nullable().optional(),
    gender: genderSchema.optional(),
    login: loginSchema.nullable().optional(),
    roles: rolesSchema.optional(), // roles in the active cycle (or `cycleId`)
    cycleId: z.string().uuid().optional(),
  })
  .strict();

export const updateMemberSchema = z
  .object({
    displayName: z.string().trim().min(1).max(120),
    messageName: z.string().trim().max(60).nullable(),
    gender: genderSchema,
    login: loginSchema.nullable(),
    aliases: z.array(z.string().trim().min(1).max(80)).max(20),
    pipedriveUserId: z.number().int().positive().nullable(),
    pipedriveHunterOptionId: z.number().int().positive().nullable(),
    active: z.boolean(),
  })
  .partial()
  .strict()
  .refine((v) => Object.keys(v).length > 0, "Nada para atualizar");

/** Empty roles = remove the person from that cycle. */
export const setRolesSchema = z.object({ cycleId: z.string().uuid().optional(), roles: rolesSchema }).strict();

// ---------- Allocations (B3: LO; sector per hunter per week) ----------
export const setAllocationSchema = z
  .object({ sectorId: z.string().uuid(), subsectorId: z.string().uuid().nullable().optional() })
  .strict();
export const copyAllocationsSchema = z.object({ fromWeekId: z.string().uuid() }).strict();

export type CreateMemberInput = z.infer<typeof createMemberSchema>;
export type UpdateMemberInput = z.infer<typeof updateMemberSchema>;

/** What anyone logged in can change in their own record: "consultor" or "consultora" in the messages. */
export const updateMyGenderSchema = z.object({ gender: z.enum(["MASCULINO", "FEMININO"]) }).strict();
export type SetRolesInput = z.infer<typeof setRolesSchema>;
export type SetAllocationInput = z.infer<typeof setAllocationSchema>;
