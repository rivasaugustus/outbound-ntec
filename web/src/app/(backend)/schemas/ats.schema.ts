import { z } from "zod";

// ATs (A4a). They come from the Pipedrive cards (services/pipedrive/import.ts).

export const listAtsQuery = z.object({
  cycleId: z.string().uuid().optional(),
  memberId: z.string().uuid().optional(), // leadership only
  status: z.enum(["SCHEDULED", "DONE", "NO_SHOW", "CANCELED"]).optional(),
  queue: z.enum(["true"]).optional(),
  period: z.enum(["week", "cycle"]).optional(), // the header's week (weekId) or cycle (cycleId); default the active cycle
  weekId: z.string().uuid().optional(),
  meeting: z.enum(["this", "next"]).optional(), // meetings of this / next calendar week (by meeting time); not with period
}).refine((q) => !(q.period && q.meeting), { message: "Use period ou meeting, não os dois", path: ["meeting"] }).transform(({ queue, ...q }) => ({ ...q, queue: queue === "true" }));

export const reconcileAtSchema = z.object({ approachId: z.string().uuid("ID inválido") }).strict();
export const markAtExternalSchema = z.object({ source: z.enum(["REFERRAL", "EMAIL"], { message: "Escolha indicação ou e-mail" }) }).strict();
export const setAtHunterSchema = z.object({ memberId: z.string().uuid("ID inválido") }).strict();
export const approachSearchQuery = z.object({ q: z.string().trim().min(2, "Digite ao menos 2 letras").max(120) });
