import type { Role } from "@/generated/prisma/enums";
import { ddmmAt } from "@/lib/date-only";

// Pure helpers for Pessoas e papéis.

export const ROLE_ORDER: Role[] = ["HUNTER", "INGRESSANTE", "CN", "LO", "GC"];

/** Logged in, active, but no role in the cycle: they see "Aguardando acesso". */
export const isWaiting = (p: { active: boolean; hasLoggedIn: boolean; roles: Role[]; isAdmin: boolean }) =>
  p.active && p.hasLoggedIn && p.roles.length === 0 && !p.isAdmin;

/** Toggle a role keeping the canonical order. */
export function toggleRole(roles: Role[], role: Role): Role[] {
  const next = roles.includes(role) ? roles.filter((r) => r !== role) : [...roles, role];
  return ROLE_ORDER.filter((r) => next.includes(r));
}

/** "Último acesso": dd/mm, or why there's none. Timestamps (not date-only), so converted to São Paulo. */
export function lastSeenLabel(p: { hasLoggedIn: boolean; lastSeenAt: string | null }): string {
  if (!p.hasLoggedIn) return "ainda não entrou";
  if (!p.lastSeenAt) return "—";
  return ddmmAt(p.lastSeenAt);
}

/** Matches the server rule (ALLOWED_EMAIL_DOMAIN); used only for the inline hint. */
export const emailInDomain = (email: string, domain: string) => email.trim().toLowerCase().endsWith(`@${domain}`);
