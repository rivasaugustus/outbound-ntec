import { z } from "zod";

/** A browser error report (error boundary or window listener). The client truncates; these are hard caps. */
export const clientErrorSchema = z.object({
  source: z.enum(["boundary", "route", "global", "window", "promise"]),
  /** where it broke, e.g. "envios:card" */
  where: z.string().max(100).optional(),
  name: z.string().max(200).optional(),
  message: z.string().max(2000),
  stack: z.string().max(8000).optional(),
  componentStack: z.string().max(4000).optional(),
  digest: z.string().max(200).optional(),
  url: z.string().max(1000),
  build: z.string().max(100).optional(),
}).strict();

export type ClientErrorInput = z.infer<typeof clientErrorSchema>;
