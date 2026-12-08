import type { Role } from "@/generated/prisma/enums";

// Acesso de quem está logado: papéis no ciclo ATIVO + admin (bootstrap). Regras B1–B4 (docs/data-model/context.md).
export type Access = {
  memberId: string | null;
  isAdmin: boolean;
  cycleId: string | null; // ciclo ativo; entre ciclos, o mais recente em que a pessoa tem papel
  roles: Role[];
};

export const NO_ACCESS: Access = { memberId: null, isAdmin: false, cycleId: null, roles: [] };

/** Liderança: vê os números de todos os hunters e do ciclo (B4). */
export const LEADERSHIP: Role[] = ["CN", "LO", "GC"];
/** Só o LO configura ciclos, semanas, alocações, cadências, modelos, personas e metas (B3). */
export const CONFIGURATORS: Role[] = ["LO"];
/** O GC e o LO administram pessoas e papéis, ou seja, liberam quem entrou (B1). */
export const PEOPLE_ADMINS: Role[] = ["GC", "LO"];
/** Quem prospecta e faz cadência (B2). */
export const PROSPECTORS: Role[] = ["HUNTER", "INGRESSANTE"];

/**
 * `allowed` indefinido = basta estar logado.
 * Admin passa em tudo. Caso contrário, precisa ter ao menos um dos papéis no ciclo ativo.
 */
export function hasAnyRole(access: Access | null | undefined, allowed?: readonly Role[]): boolean {
  if (!access) return false;
  if (access.isAdmin) return true;
  if (!allowed) return true;
  return access.roles.some((r) => allowed.includes(r));
}

/** ADMIN_EMAILS="a@x.com, b@x.com" → conjunto normalizado. */
export function parseAdminEmails(raw: string | undefined | null): Set<string> {
  return new Set(
    (raw ?? "")
      .split(",")
      .map((e) => e.trim().toLowerCase())
      .filter(Boolean)
  );
}

export function isAdminEmail(email: string | null | undefined, raw = process.env.ADMIN_EMAILS): boolean {
  if (!email) return false;
  return parseAdminEmails(raw).has(email.trim().toLowerCase());
}
