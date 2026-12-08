import { addDays, dayStartUtc, ddmm } from "@/lib/date-only";
import { isBusinessDay, type Holidays, type Ymd } from "@/lib/outbound/cadence";

// A6 (user decisions 2026-12-05 and 2026-12-07): available = free for the hunter and for at least 1
// CN of the active cycle, in the next 10 business days, 8h–18h, in 1-hour slots on the hour. A CN
// whose calendar can't be read counts as unavailable. Copied text: "terça (16/12) às 10h ou 14h;
// quarta (17/12) às 9h".

export const SLOT_DAYS = 10;
export const FIRST_HOUR = 8;
export const LAST_HOUR = 18; // the last slot ends here
export const SLOT_HOURS = Array.from({ length: LAST_HOUR - FIRST_HOUR }, (_, i) => FIRST_HOUR + i);

/** Busy intervals (ISO instants) from Google free/busy; null = calendar not readable. */
export type Busy = { start: string; end: string }[] | null;
export type CalendarPerson = { memberId: string; busy: Busy };
export type Slot = { start: string; hour: number; cns: string[] };
export type SlotDay = { ymd: Ymd; slots: Slot[] };

/** The next `count` business days, starting today. */
export function slotDays(today: Ymd, holidays: Holidays, count = SLOT_DAYS): Ymd[] {
  const out: Ymd[] = [];
  for (let d = today; out.length < count; d = addDays(d, 1)) if (isBusinessDay(d, holidays)) out.push(d);
  return out;
}

/** Instant of `hour`:00 on a local day. */
export const slotStart = (ymd: Ymd, hour: number, timezone: string) => new Date(dayStartUtc(ymd, timezone).getTime() + hour * 3_600_000);

/** Free in [start, end): no busy interval overlaps it. A null calendar is never free. */
export function isFree(busy: Busy, start: Date, end: Date): boolean {
  if (!busy) return false;
  return !busy.some((b) => Date.parse(b.start) < end.getTime() && Date.parse(b.end) > start.getTime());
}

/** Slots free for the hunter and at least one CN (with which CNs are free); slots already started are left out. */
export function availableSlots(opts: { days: Ymd[]; timezone: string; now: Date; hunter: Busy; cns: CalendarPerson[] }): SlotDay[] {
  const { days, timezone, now, hunter, cns } = opts;
  return days.map((ymd) => ({
    ymd,
    slots: SLOT_HOURS.flatMap((hour) => {
      const start = slotStart(ymd, hour, timezone);
      const end = new Date(start.getTime() + 3_600_000);
      if (start <= now || !isFree(hunter, start, end)) return [];
      const free = cns.filter((c) => isFree(c.busy, start, end)).map((c) => c.memberId);
      return free.length ? [{ start: start.toISOString(), hour, cns: free }] : [];
    }),
  }));
}

const WEEKDAYS = ["domingo", "segunda", "terça", "quarta", "quinta", "sexta", "sábado"];
export const weekdayOf = (ymd: Ymd) => WEEKDAYS[new Date(`${ymd}T12:00:00Z`).getUTCDay()];

/** "9h", "9h, 10h ou 14h". */
export function hoursText(hours: number[]): string {
  const h = hours.map((x) => `${x}h`);
  return h.length <= 1 ? (h[0] ?? "") : `${h.slice(0, -1).join(", ")} ou ${h.at(-1)}`;
}

/** "terça (16/12) às 10h ou 14h; quarta (17/12) às 9h" (days without slots are skipped). */
export function slotsText(days: { ymd: Ymd; hours: number[] }[]): string {
  return days.filter((d) => d.hours.length).map((d) => `${weekdayOf(d.ymd)} (${ddmm(d.ymd)}) às ${hoursText(d.hours)}`).join("; ");
}
