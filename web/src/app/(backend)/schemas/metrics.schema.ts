import { z } from "zod";

// Painel semanal (A5a): the header's week, or the current week of the header's / active cycle.
export const weekPanelQuery = z.object({
  weekId: z.string().uuid().optional(),
  cycleId: z.string().uuid().optional(),
  /** the Painel's week picker: week number in the cycle (cycleId, else the current one) */
  week: z.coerce.number().int().min(1).optional(),
});

// Hunter da Semana: any day of the week (Monday→Sunday); default today.
export const hunterWeekQuery = z.object({
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Data inválida (AAAA-MM-DD)").optional(),
});
export { hunterScoreConfigSchema } from "@/lib/outbound/hunter-score";

// Evolução: the header's cycle, else the active one.
export const evolutionQuery = z.object({ cycleId: z.string().uuid().optional() });
export const competitionQuery = evolutionQuery;
/** CSV exports (backup, B25): the ranking per cycle or per week of the cycle. */
export const rankingCsvQuery = z.object({ view: z.enum(["ciclo", "semanas"]).default("ciclo"), cycleId: z.string().uuid().optional(), token: z.string().optional() });
