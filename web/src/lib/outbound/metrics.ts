import { isBusinessDay, type Holidays, type Ymd } from "@/lib/outbound/cadence";
import { addDays } from "@/lib/date-only";
import { goalSignal, type GoalSignal } from "@/lib/goal-signal";

// Pure rules of the weekly panel (A5a, context.md §16). The service aggregates in the DB and
// hands the small results here. Ported from the old app's dashRitmo/dashHunters.

export type Rate = { n: number; d: number; pct: number | null };

const r1 = (v: number) => Math.round(v * 10) / 10;

export const rate = (n: number, d: number): Rate => ({ n, d, pct: d ? r1((n / d) * 100) : null });

/** Business days from `from` to `to`, both included (0 when from > to). */
export function businessDaysBetween(from: Ymd, to: Ymd, holidays: Holidays): number {
  let n = 0;
  for (let d = from; d <= to; d = addDays(d, 1)) if (isBusinessDay(d, holidays)) n++;
  return n;
}

export type WeekPace = {
  done: number; target: number | null; missing: number | null;
  /** business days before today (today is still open, so it counts as ahead) */
  elapsed: number; left: number;
  perDay: number | null; neededPerDay: number | null; projected: number;
  signal: GoalSignal | null;
};

/**
 * Q3 "Estamos atrás da meta de ATs da semana?": the rhythm of the closed days (ATs booked before today
 * per elapsed business day)
 * projected over the days left, read with `goalSignal` (ok = reaches the target, near = 70%+).
 * Null signal without a target, or on the first day with nothing yet (no rhythm to read).
 */
export function weekPace({ done, doneBeforeToday = done, target, startsOn, endsOn, today, holidays }: {
  done: number; doneBeforeToday?: number; target: number | null; startsOn: Ymd; endsOn: Ymd; today: Ymd; holidays: Holidays;
}): WeekPace {
  const elapsed = businessDaysBetween(startsOn, today > endsOn ? endsOn : addDays(today, -1), holidays);
  const left = today > endsOn ? 0 : businessDaysBetween(today < startsOn ? startsOn : today, endsOn, holidays);
  // the rhythm comes from the closed days only, so a burst of bookings this morning doesn't inflate it
  const perDay = elapsed ? r1(doneBeforeToday / elapsed) : null;
  const projected = perDay === null ? done : Math.round(done + (doneBeforeToday / elapsed) * left);
  const missing = target === null ? null : Math.max(0, target - done);
  const neededPerDay = missing === null || !left ? null : r1(missing / left);
  const signal = target !== null && (done >= target || elapsed > 0) ? goalSignal(projected, target) : null;
  return { done, target, missing, elapsed, left, perDay, neededPerDay, projected, signal };
}

/** Q7: the team goal split evenly, as a reference only (the prototype says the goal is the team's). */
export const hunterShare = (target: number | null, hunters: number) => (target === null || !hunters ? null : r1(target / hunters));

/** Q6: companies prospected vs the weekly target per hunter (`goalSignal`); no target, no signal. */
export const prospectionSignal = (companies: number, target: number | null): GoalSignal | null => (target === null ? null : goalSignal(companies, target));

/** Q5: how bad a hunter's backlog is today (prototype: 5+ alta, 2+ média, else baixa). */
export const lateSeverity = (late: number) => (late >= 5 ? "high" : late >= 2 ? "medium" : late > 0 ? "low" : null);

export type AdvanceCard = { status: string; stageIds: readonly number[] };

/**
 * Q10: an AT advanced when its Pipedrive card reached an advance stage (Aprofundamento Marcada or
 * further, `countsAsAdvance`) or was won. Without a mirrored card, the AT's own last stage decides.
 */
export function advanced(
  at: { pipedriveDealId: number | null; pipedriveStageId: number | null },
  cards: ReadonlyMap<number, AdvanceCard>,
  advanceStages: ReadonlySet<number>,
): boolean {
  const card = at.pipedriveDealId === null ? undefined : cards.get(at.pipedriveDealId);
  if (card) return card.status === "WON" || card.stageIds.some((s) => advanceStages.has(s));
  return at.pipedriveStageId !== null && advanceStages.has(at.pipedriveStageId);
}

export type ConversionRow = { key: string; label: string; positive: number; ats: number };

/**
 * Q4 "O que está convertendo mais?": the best positive-reply → AT rate among rows with enough
 * replies to mean something (`minPositive`); ties go to the one with more ATs.
 */
export function topConverter<T extends ConversionRow>(rows: T[], minPositive = 3): (T & { rate: Rate }) | null {
  const ranked = rows
    .filter((r) => r.positive >= minPositive)
    .map((r) => ({ ...r, rate: rate(r.ats, r.positive) }))
    .sort((a, b) => (b.rate.pct ?? 0) - (a.rate.pct ?? 0) || b.ats - a.ats);
  return ranked[0] ?? null;
}

export type ReplyCount = { sent: number; replies: number; positive: number };

/** Q8: reply and positive-reply rates over touches sent. */
export const replyRates = ({ sent, replies, positive }: ReplyCount) => ({ sent, replies: rate(replies, sent), positive: rate(positive, sent) });

// ── Evolução (A5b) ────────────────────────────────────────────────────────────────────────────

export type WeekSpan = { startsOn: Ymd; endsOn: Ymd };

/** Index of the week whose dates contain `ymd` (weeks don't overlap), or -1 (a weekend between weeks, outside the cycle). */
export function weekIndexOf(weeks: readonly WeekSpan[], ymd: Ymd): number {
  return weeks.findIndex((w) => w.startsOn <= ymd && ymd <= w.endsOn);
}

/**
 * "Toques atrasados em aberto no fim da semana", rebuilt from history: touches planned by the end
 * of the week and sent after it. Touches never sent (the approach closed) can't be seen, so past
 * weeks are a floor; the open week adds what is late right now.
 */
export function lateOpenAt(endsOn: Ymd, lateTouches: readonly { plannedOn: Ymd; sentOn: Ymd }[]): number {
  return lateTouches.filter((t) => t.plannedOn <= endsOn && t.sentOn > endsOn).length;
}

/** Mean, one decimal (companies per hunter, ATs per week); null when there is nothing to divide by. */
export const mean = (total: number, count: number) => (count ? r1(total / count) : null);
