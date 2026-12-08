import { obligationSignal, type GoalSignal } from "@/lib/goal-signal";
import type { Evolution, FullPanel, PanelHunter } from "../actions/hunters";

// Pure rows and text of the Hunters screen (B6d, prototype 5.12), unit-tested.

export const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;
const wk = (n: number) => `S${String(n).padStart(2, "0")}`;

export type HunterRow = PanelHunter & { status: GoalSignal; companyGoal: number | null };
const RANK: Record<GoalSignal, number> = { low: 0, near: 1, ok: 2 };

/** Every hunter of the week with the Situação; who needs attention first, then by name. */
export function hunterRows(p: Pick<FullPanel, "hunters" | "week">): HunterRow[] {
  return p.hunters
    .map((h) => ({ ...h, status: obligationSignal(h, p.week.companyTarget), companyGoal: h.prospects ? p.week.companyTarget : null }))
    .sort((a, b) => RANK[a.status] - RANK[b.status] || b.lateToday - a.lateToday || a.name.localeCompare(b.name));
}

/** Header numbers: how many are on target and how many have something late. */
export const statusCounts = (rows: HunterRow[]) => ({
  ok: rows.filter((r) => r.status === "ok").length,
  late: rows.filter((r) => r.lateToday > 0).length,
  total: rows.length,
});

export type HunterWeekBar = { key: string; label: string; ats: number; companies: number; onTime: number | null; partial: boolean; current: boolean };
export type HunterProfile = { weeks: HunterWeekBar[]; cycleAts: number; maxAts: number };

/** The drawer's evolution for one hunter (Evolução series), the panel's week highlighted. Null while loading. */
export function hunterProfile(evo: Evolution | undefined, memberId: string, weekId: string): HunterProfile | null {
  if (!evo) return null;
  const h = evo.hunters.find((x) => x.memberId === memberId); // absent = no numbers in the series yet
  const weeks = evo.weeks.map((w, i) => ({
    key: w.weekId, label: wk(w.number), ats: h?.ats[i] ?? 0, companies: h?.companies[i] ?? 0, onTime: h?.onTime[i] ?? null,
    partial: w.partial, current: w.weekId === weekId,
  }));
  return { weeks, cycleAts: weeks.reduce((s, w) => s + w.ats, 0), maxAts: Math.max(1, ...weeks.map((w) => w.ats)) };
}

/** "Saúde nesta semana" / "sem alocação nesta semana" */
export const sectorLine = (h: Pick<PanelHunter, "sector" | "prospects">) =>
  `${h.sector ? `Alocado em ${h.sector}` : "Sem alocação"} nesta semana${h.prospects ? "" : " · não prospecta (sem meta de empresas)"}`;

export const pctText = (pct: number | null) => (pct === null ? "—" : `${String(pct).replace(".", ",")}%`);
