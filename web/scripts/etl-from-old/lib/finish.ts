// Pure rules of the finishing phase (C2d), unit-tested in tests/unit/lib/etl-finish.test.ts.

import { planRound, type StepDef, type TouchFact, type Ymd } from "../../../src/lib/outbound/cadence";

/**
 * Whether a round-1 cadence is over (mapping step 8): every step of both tracks sent, skipped or not
 * applicable, with no touch left to send. The old app marked these "concluido" by hand; the ones it
 * left "em_cadencia" become DONE/CADENCE_FINISHED.
 */
export function roundFinished(steps: StepDef[], touches: TouchFact[], start: Ymd, noWhatsapp: boolean, today: Ymd, holidays: ReadonlySet<Ymd>): boolean {
  const active = steps.filter((s) => s.active).sort((a, b) => a.step - b.step);
  return planRound({ steps: active, touches, round: 1, roundStart: start, noWhatsapp, today, holidays }).finished;
}

export type Counts = { contacts: number; sends: number; replies: number; ats: number };
export const ZERO: Counts = { contacts: 0, sends: 0, replies: 0, ats: 0 };

/** Lines "cycle · hunter: old → new" where any count differs (old and new keyed by "cycle|member"). */
export function countDiffs(old: ReadonlyMap<string, Counts>, now: ReadonlyMap<string, Counts>, label: (key: string) => string): string[] {
  const keys = [...new Set([...old.keys(), ...now.keys()])].sort((a, b) => label(a).localeCompare(label(b)));
  const out: string[] = [];
  for (const k of keys) {
    const a = old.get(k) ?? ZERO, b = now.get(k) ?? ZERO;
    const diff = (Object.keys(ZERO) as (keyof Counts)[]).filter((f) => a[f] !== b[f]);
    if (diff.length) out.push(`${label(k)}: ${diff.map((f) => `${f} ${a[f]} → ${b[f]}`).join(", ")}`);
  }
  return out;
}
