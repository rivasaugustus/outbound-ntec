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
