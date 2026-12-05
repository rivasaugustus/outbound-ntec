import { z } from "zod";

// Painel semanal (A5a): the header's week, or the current week of the header's / active cycle.
export const weekPanelQuery = z.object({
  weekId: z.string().uuid().optional(),
  cycleId: z.string().uuid().optional(),
});
