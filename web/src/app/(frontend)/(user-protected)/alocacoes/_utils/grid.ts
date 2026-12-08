import type { Role } from "@/generated/prisma/enums";

// Pure helpers for the allocation grid (hunters × weeks).

/** Weeks around the current one: `before` earlier weeks, the current, `after` later ones. */
export function visibleWeeks<W extends { id: string }>(weeks: W[], currentId: string | null, before = 2, after = 1): W[] {
  if (!weeks.length) return [];
  const i = Math.max(0, weeks.findIndex((w) => w.id === currentId));
  const start = Math.max(0, Math.min(i - before, weeks.length - (before + after + 1)));
  return weeks.slice(start, start + before + after + 1);
}

/** Only hunters and ingressantes are allocated. */
export const isProspector = (roles: Role[]) => roles.includes("HUNTER") || roles.includes("INGRESSANTE");

export const cellKey = (weekId: string, memberId: string) => `${weekId}|${memberId}`;

export function indexAllocations<A extends { weekId: string; memberId: string }>(byWeek: Record<string, A[]>): Map<string, A> {
  const map = new Map<string, A>();
  for (const list of Object.values(byWeek)) for (const a of list) map.set(cellKey(a.weekId, a.memberId), a);
  return map;
}

export const cellLabel = (a: { sector: { name: string }; subsector: { name: string } | null } | undefined) =>
  a ? (a.subsector ? `${a.sector.name} › ${a.subsector.name}` : a.sector.name) : null;
