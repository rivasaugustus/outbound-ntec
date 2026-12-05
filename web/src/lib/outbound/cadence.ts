import type { Channel } from "@/generated/prisma/enums";

// The cadence engine (A3), pure and on "YYYY-MM-DD" strings with UTC math (no timezone drift).
// Rules (docs/data-model/context.md B10, B11; README `touch`):
// - One structure for everyone; only active steps count, in step order (B8, B9).
// - Future touches are not stored: each step's planned date is the previous step's real day
//   (sent, or skipped) + its `offsetBusinessDays`, in business days without holidays. So the next
//   touches "move along" when one is late (B10, R5).
// - Late = past its own (chained) planned date. A touch sent after it is "cumprido (atrasado)".
//   This differs from the old app, which compared with the original schedule and kept every later
//   touch late after one slip (decision 2026-12-05, from README `touch` and question 5).
// - Only the first open step is due: the cadence stops until it is done (B10).
// - "Sem WhatsApp": WhatsApp steps don't apply and are not pending (B11). They are computed, not
//   stored, so the flag can be undone; the chain passes through their planned date (old app).

export type Ymd = string;
export type Holidays = ReadonlySet<Ymd>;
const NONE: Holidays = new Set();

export type StepDef = { step: number; label: string; channel: Channel; offsetBusinessDays: number; active: boolean };
/** A stored touch. `skippedOn` = local day the skip was recorded (only for skipped touches). */
export type TouchFact = { step: number; round: number; sentOn: Ymd | null; skipped: boolean; skippedOn?: Ymd | null };

export type StepState = "sent" | "skipped" | "not_applicable" | "next" | "upcoming";
export type StepPlan = { step: number; label: string; channel: Channel; plannedOn: Ymd; state: StepState; sentOn: Ymd | null; late: boolean };
export type NextTouch = { step: number; label: string; channel: Channel; plannedOn: Ymd; late: boolean };
export type RoundPlan = { steps: StepPlan[]; next: NextTouch | null; finished: boolean };

function addDays(ymd: Ymd, days: number): Ymd {
  const d = new Date(`${ymd}T00:00:00.000Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

export function isBusinessDay(ymd: Ymd, holidays: Holidays = NONE): boolean {
  const wd = new Date(`${ymd}T00:00:00.000Z`).getUTCDay();
  return wd !== 0 && wd !== 6 && !holidays.has(ymd);
}

/** Adds N business days (Mon–Fri, no holidays). With N = 0, a non-business day rolls to the next one. */
export function addBusinessDays(ymd: Ymd, days: number, holidays: Holidays = NONE): Ymd {
  let cur = ymd.slice(0, 10);
  if (days <= 0) {
    while (!isBusinessDay(cur, holidays)) cur = addDays(cur, 1);
    return cur;
  }
  for (let left = days; left > 0;) {
    cur = addDays(cur, 1);
    if (isBusinessDay(cur, holidays)) left--;
  }
  return cur;
}

export const stepApplies = (s: Pick<StepDef, "channel">, noWhatsapp: boolean) => !(noWhatsapp && s.channel === "WHATSAPP");

/**
 * One round of one approach: every active step with its planned date and state, the next touch
 * (null when the round is finished) and whether every applicable step is done.
 * `roundStart` = the day the round started (round 1: `approach.cadenceStartOn`; later rounds: the
 * resumption day, A3c). `today` decides "late".
 */
export function planRound({ steps, touches, round, roundStart, noWhatsapp, today, holidays = NONE }: {
  steps: StepDef[]; touches: TouchFact[]; round: number; roundStart: Ymd; noWhatsapp: boolean; today: Ymd; holidays?: Holidays;
}): RoundPlan {
  const done = new Map(touches.filter((t) => t.round === round).map((t) => [t.step, t]));
  const out: StepPlan[] = [];
  let next: NextTouch | null = null;
  let base = roundStart.slice(0, 10);
  for (const s of [...steps].filter((x) => x.active).sort((a, b) => a.step - b.step)) {
    const plannedOn = addBusinessDays(base, s.offsetBusinessDays, holidays);
    const t = done.get(s.step);
    const head = { step: s.step, label: s.label, channel: s.channel, plannedOn };
    if (t?.sentOn) {
      out.push({ ...head, state: "sent", sentOn: t.sentOn, late: t.sentOn > plannedOn });
      base = t.sentOn;
    } else if (t?.skipped) {
      out.push({ ...head, state: "skipped", sentOn: null, late: false });
      base = t.skippedOn ?? plannedOn;
    } else if (!stepApplies(s, noWhatsapp)) {
      out.push({ ...head, state: "not_applicable", sentOn: null, late: false });
      base = plannedOn;
    } else if (!next) {
      next = { ...head, late: plannedOn < today };
      out.push({ ...head, state: "next", sentOn: null, late: next.late });
      base = plannedOn;
    } else {
      out.push({ ...head, state: "upcoming", sentOn: null, late: false });
      base = plannedOn;
    }
  }
  return { steps: out, next, finished: !next };
}

export type QueueEntry<T> = { item: T; next: NextTouch };

/** Due on `date`: the next touch is planned for that day or earlier. Late first, then by planned date. */
export function dueOn<T>(entries: QueueEntry<T>[], date: Ymd, name: (t: T) => string = () => ""): QueueEntry<T>[] {
  return entries
    .filter((e) => e.next.plannedOn <= date)
    .sort((a, b) => Number(b.next.late) - Number(a.next.late) || a.next.plannedOn.localeCompare(b.next.plannedOn) || name(a.item).localeCompare(name(b.item), "pt-BR"));
}

/** Header numbers (R6): touches done that day, approaches still pending (each once), late ones among them. */
export function dayProgress(doneToday: number, queue: { late: boolean }[]) {
  const late = queue.filter((q) => q.late).length;
  return { done: doneToday, pending: queue.length, late, total: doneToday + queue.length };
}
