import type { Role } from "@/generated/prisma/enums";

export const ROLE_LABELS: Record<Role, string> = {
  HUNTER: "Hunter",
  INGRESSANTE: "Ingressante",
  CN: "CN",
  LO: "LO",
  GC: "GC",
};
