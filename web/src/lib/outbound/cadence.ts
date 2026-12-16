import type { Channel } from "@/generated/prisma/enums";

// The cadence engine (A3), pure and on "YYYY-MM-DD" strings with UTC math (no timezone drift).
// Rules (docs/data-model/context.md B10, B10b, B11; README `touch`):
// - One structure for everyone; only active steps count, in step order (B8, B9).
// - Two parallel tracks (user decision 2026-12-07, B10b): WhatsApp steps form one track, every other
//   channel the main track. Each step is planned from the real day of the previous step of ITS track
//   (sent, or skipped), applying the offsets of every step in between, so with everything on time the
//   dates are the single chain's. WhatsApp 1 waits for the main step before it (LinkedIn 1) to be done.
// - Future touches are not stored: the next touches "move along" when one is late (B10, R5).
// - Late = past its own planned date, main track only: a WhatsApp touch is never late (B10b).
// - In each track only the first open step is due: that track stops until it is done (B10). A late
//   WhatsApp never holds the main track back. The round finishes when both tracks are done.
// - "Sem WhatsApp": WhatsApp steps don't apply and are not pending (B11). They are computed, not
//   stored, so the flag can be undone.
// - Call steps (B11b, user decision 2026-12-13) don't apply without a phone or with "sem WhatsApp";
//   otherwise they are main-track steps (late when past their day, the next main step waits).

export type Ymd = string;
export type Holidays = ReadonlySet<Ymd>;
const NONE: Holidays = new Set();

export type StepDef = { step: number; label: string; channel: Channel; offsetBusinessDays: number; active: boolean };
/** A stored touch. `skippedOn` = local day the skip was recorded (only for skipped touches). */
export type TouchFact = { step: number; round: number; sentOn: Ymd | null; skipped: boolean; skippedOn?: Ymd | null };

export type StepState = "sent" | "skipped" | "not_applicable" | "next" | "upcoming";
export type StepPlan = { step: number; label: string; channel: Channel; plannedOn: Ymd; state: StepState; sentOn: Ymd | null; late: boolean };
export type NextTouch = { step: number; label: string; channel: Channel; plannedOn: Ymd; late: boolean };
/**
 * `nexts` = the due touch of each track (main first). `next` = the main track's, else WhatsApp's: the
 * one the single-touch views show ("Próximo envio", late counts), so a late main touch is never hidden.
 */
export type RoundPlan = { steps: StepPlan[]; next: NextTouch | null; nexts: NextTouch[]; finished: boolean };

function addDays(ymd: Ymd, days: number): Ymd {
  const d = new Date(`${ymd}T00:00:00.000Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

// Brazilian national holidays plus the festive eves (24/12, 31/12): never a business day, even when
// nobody registered them on the Feriados screen (which still adds local ones).
const FIXED_OFF = new Set(["01-01", "04-21", "05-01", "09-07", "10-12", "11-02", "11-15", "11-20", "12-24", "12-25", "12-31"]);
// Carnaval (Mon, Tue), Sexta-feira Santa and Corpus Christi, as offsets from Easter Sunday.
const EASTER_OFF = [-48, -47, -2, 60];
const movableCache = new Map<number, Set<Ymd>>();

/** Easter Sunday (Gregorian, anonymous algorithm). */
function easter(y: number): Ymd {
  const a = y % 19, b = Math.floor(y / 100), c = y % 100, d = Math.floor(b / 4), e = b % 4;
  const f = Math.floor((b + 8) / 25), g = Math.floor((b - f + 1) / 3), h = (19 * a + b - d - g + 15) % 30;
  const i = Math.floor(c / 4), k = c % 4, l = (32 + 2 * e + 2 * i - h - k) % 7, m = Math.floor((a + 11 * h + 22 * l) / 451);
  const month = Math.floor((h + l - 7 * m + 114) / 31), day = ((h + l - 7 * m + 114) % 31) + 1;
  return `${y}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
}

/** National holidays and festive days, so cadence and slot suggestions skip them without manual setup. */
export function isNationalHoliday(ymd: Ymd): boolean {
  if (FIXED_OFF.has(ymd.slice(5, 10))) return true;
  const y = Number(ymd.slice(0, 4));
  let movable = movableCache.get(y);
  if (!movable) movableCache.set(y, (movable = new Set(EASTER_OFF.map((o) => addDays(easter(y), o)))));
  return movable.has(ymd.slice(0, 10));
}

export function isBusinessDay(ymd: Ymd, holidays: Holidays = NONE): boolean {
  const wd = new Date(`${ymd}T00:00:00.000Z`).getUTCDay();
  return wd !== 0 && wd !== 6 && !holidays.has(ymd) && !isNationalHoliday(ymd);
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

/** `noPhone` = the contact has no phone (call steps only; left out = it has one). */
export function stepApplies(s: Pick<StepDef, "channel">, noWhatsapp: boolean, noPhone = false): boolean {
  if (s.channel === "WHATSAPP") return !noWhatsapp;
  if (s.channel === "CALL") return !noWhatsapp && !noPhone;
  return true;
}

export const isWhatsappTrack = (s: Pick<StepDef, "channel">) => s.channel === "WHATSAPP";

/**
 * One round of one approach: every active step with its planned date and state, the due touch of each
 * track and whether every applicable step is done.
 * `roundStart` = the day the round started (round 1: `approach.cadenceStartOn`; later rounds: the
 * resumption day, A3c). `today` decides "late".
 */
export function planRound({ steps, touches, round, roundStart, noWhatsapp, noPhone = false, today, holidays = NONE }: {
  steps: StepDef[]; touches: TouchFact[]; round: number; roundStart: Ymd; noWhatsapp: boolean; noPhone?: boolean; today: Ymd; holidays?: Holidays;
}): RoundPlan {
  const done = new Map(touches.filter((t) => t.round === round).map((t) => [t.step, t]));
  const ordered = [...steps].filter((x) => x.active).sort((a, b) => a.step - b.step);
  const out: StepPlan[] = [];
  // per step: the day the chain continues from (real day when done, else the planned day) and whether it is done
  const reach: { day: Ymd; done: boolean }[] = [];
  const open = { main: false, wa: false }; // a track already has its due (or blocked) step
  const nexts: NextTouch[] = [];
  ordered.forEach((s, i) => {
    const wa = isWhatsappTrack(s);
    // anchor: the previous step of the same track; WhatsApp's first step anchors on the main step before it
    let a = i - 1;
    while (a >= 0 && isWhatsappTrack(ordered[a]) !== wa) a--;
    if (a < 0 && wa) { a = i - 1; while (a >= 0 && isWhatsappTrack(ordered[a])) a--; }
    let plannedOn = a < 0 ? roundStart.slice(0, 10) : reach[a].day;
    for (let k = a + 1; k <= i; k++) plannedOn = addBusinessDays(plannedOn, ordered[k].offsetBusinessDays, holidays);
    const anchorDone = a < 0 || reach[a].done;
    const t = done.get(s.step);
    const head = { step: s.step, label: s.label, channel: s.channel, plannedOn };
    const track = wa ? "wa" : "main";
    if (t?.sentOn) {
      out.push({ ...head, state: "sent", sentOn: t.sentOn, late: !wa && t.sentOn > plannedOn });
      reach.push({ day: t.sentOn, done: true });
    } else if (t?.skipped) {
      out.push({ ...head, state: "skipped", sentOn: null, late: false });
      reach.push({ day: t.skippedOn ?? plannedOn, done: true });
    } else if (!stepApplies(s, noWhatsapp, noPhone)) {
      out.push({ ...head, state: "not_applicable", sentOn: null, late: false });
      reach.push({ day: plannedOn, done: true });
    } else if (!open[track] && anchorDone) {
      open[track] = true;
      const late = !wa && plannedOn < today;
      nexts.push({ ...head, late });
      out.push({ ...head, state: "next", sentOn: null, late });
      reach.push({ day: plannedOn, done: false });
    } else {
      open[track] = true;
      out.push({ ...head, state: "upcoming", sentOn: null, late: false });
      reach.push({ day: plannedOn, done: false });
    }
  });
  nexts.sort((x, y) => Number(isWhatsappTrack(x)) - Number(isWhatsappTrack(y)));
  return { steps: out, next: nexts[0] ?? null, nexts, finished: !out.some((p) => p.state === "next" || p.state === "upcoming") };
}

export type QueueEntry<T> = { item: T; next: NextTouch };

/** Due on `date`: the next touch is planned for that day or earlier. Late first, then by planned date. */
export function dueOn<T>(entries: QueueEntry<T>[], date: Ymd, name: (t: T) => string = () => ""): QueueEntry<T>[] {
  return entries
    .filter((e) => e.next.plannedOn <= date)
    .sort((a, b) => Number(b.next.late) - Number(a.next.late) || a.next.plannedOn.localeCompare(b.next.plannedOn) || name(a.item).localeCompare(name(b.item), "pt-BR"));
}

/** Header numbers (R6): touches done that day, touches still due (a contact can have one per track), late ones among them. */
export function dayProgress(doneToday: number, queue: { late: boolean }[]) {
  const late = queue.filter((q) => q.late).length;
  return { done: doneToday, pending: queue.length, late, total: doneToday + queue.length };
}
