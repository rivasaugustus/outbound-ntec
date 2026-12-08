export type GoalSignal = "ok" | "near" | "low";

/** At or above the goal = ok; at least 70% = near; else low (prototype `sigKind`). No goal = ok. */
export function goalSignal(value: number, goal: number): GoalSignal {
  if (goal <= 0 || value >= goal) return "ok";
  return value >= goal * 0.7 ? "near" : "low";
}

/** "12,5%" (pt-BR, one decimal). */
export function formatPct(part: number, total: number): string {
  const v = total ? (part / total) * 100 : 0;
  return `${v.toFixed(1).replace(".", ",")}%`;
}

/**
 * A hunter's week obligations (prototype Hunters/Início "Situação"): Na meta = companies at the
 * target and nothing late; Perto = up to 30% below or a few late (< 5); Abaixo = the rest.
 * Hunters who don't prospect (or no company target) are judged on late touches only.
 */
export function obligationSignal(h: { companies: number; lateToday: number; prospects: boolean }, companyTarget: number | null): GoalSignal {
  const goal = h.prospects ? companyTarget : null;
  if (goal === null) return h.lateToday === 0 ? "ok" : h.lateToday < 5 ? "near" : "low";
  if (h.companies >= goal && h.lateToday === 0) return "ok";
  return h.companies >= goal * 0.7 && h.lateToday < 5 ? "near" : "low";
}
