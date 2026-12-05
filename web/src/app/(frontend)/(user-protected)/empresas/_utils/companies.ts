import type { PreviewRow, Prospection } from "../actions/companies";

// Pure helpers for Empresas.

/** Names that will be registered: new, similar (check first) and free (registered but available). */
export const registerable = (rows: PreviewRow[]) => rows.filter((r) => r.status === "new" || r.status === "similar" || r.status === "free");

export function previewCounts(rows: PreviewRow[]) {
  const n = (...k: PreviewRow["status"][]) => rows.filter((r) => k.includes(r.status)).length;
  return { toRegister: n("new", "similar", "free"), mine: n("mine"), blocked: n("blocked") };
}

/** Prospections grouped by week number, most recent first; inside a week, by company name. */
export function groupByWeek(list: Prospection[]): { week: number | null; items: Prospection[] }[] {
  const map = new Map<number | null, Prospection[]>();
  for (const p of list) map.set(p.week?.number ?? null, [...(map.get(p.week?.number ?? null) ?? []), p]);
  return [...map.entries()]
    .sort(([a], [b]) => (b ?? -1) - (a ?? -1))
    .map(([week, items]) => ({ week, items: [...items].sort((x, y) => x.company.name.localeCompare(y.company.name, "pt-BR")) }));
}

/** Toast after registering: "3 empresas cadastradas em S08. Agora são 11 de 10." */
export function registeredMessage(saved: number, weekLabel: string, nowCount: number, target: number | null | undefined): string {
  const base = `${saved} ${saved === 1 ? "empresa cadastrada" : "empresas cadastradas"} em ${weekLabel}.`;
  return target ? `${base} Agora são ${nowCount} de ${target}.` : base;
}
