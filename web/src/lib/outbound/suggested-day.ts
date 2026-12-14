import { ddmm } from "@/lib/date-only";
import { weekdayOf, type SlotDay } from "@/lib/outbound/slots";

// [DIA_SUGERIDO] from the calendars (user decisions 2026-12-11): 2 options on different days, spread
// over the day's contacts so two leads don't get the same time while there are slots. Afternoons only
// (user decision 2026-12-14): once every free afternoon was handed out they repeat, and a morning is
// suggested only when no afternoon is free at all. Slots = free for the hunter and at least 1 CN (lib/outbound/slots).
// Today is left out: the message goes out today, the meeting is from the next business day on.

export const AFTERNOON_FROM = 13;
export type PoolSlot = { ymd: string; hour: number };

/** Interleaves days: day1 13h, day2 13h, day3 13h, day1 14h… (neighbours fall on different days). */
function interleave(days: PoolSlot[][]): PoolSlot[] {
  const out: PoolSlot[] = [];
  for (let i = 0; days.some((d) => i < d.length); i++) for (const d of days) if (i < d.length) out.push(d[i]);
  return out;
}

/** Slots to hand out, interleaved by day: the free afternoons; the mornings only when no afternoon is free. */
export function suggestionPool(days: SlotDay[], today: string): PoolSlot[] {
  const future = days.filter((d) => d.ymd > today);
  const part = (pm: boolean) => interleave(future.map((d) => d.slots.filter((s) => (s.hour >= AFTERNOON_FROM) === pm).map((s) => ({ ymd: d.ymd, hour: s.hour }))));
  const afternoons = part(true);
  return afternoons.length ? afternoons : part(false);
}

const label = (s: PoolSlot) => `${weekdayOf(s.ymd)} (${ddmm(s.ymd)}) às ${s.hour}h`;

/** "terça (16/12) às 14h ou quarta (17/12) às 15h" (in time order; 1 slot → 1 option). */
export function suggestionText(slots: PoolSlot[]): string {
  const unique = slots.filter((s, i) => slots.findIndex((o) => o.ymd === s.ymd && o.hour === s.hour) === i);
  const sorted = [...unique].sort((a, b) => a.ymd.localeCompare(b.ymd) || a.hour - b.hour);
  return sorted.map(label).join(" ou ");
}

/**
 * The pool cut into pairs in order: each slot goes with the first later free slot on another day;
 * the same day only when no other day has a slot left. A slot left over at the end goes with the
 * first slot of another day again (a repeat beats a lone option); alone only if the pool has one slot.
 */
export function suggestionPairs(pool: PoolSlot[]): PoolSlot[][] {
  const used = new Set<number>();
  const pairs: PoolSlot[][] = [];
  pool.forEach((s, i) => {
    if (used.has(i)) return;
    used.add(i);
    const free = (j: number) => j > i && !used.has(j);
    let j = pool.findIndex((o, k) => free(k) && o.ymd !== s.ymd);
    if (j < 0) j = pool.findIndex((_, k) => free(k));
    if (j >= 0) used.add(j);
    else j = [pool.findIndex((o) => o.ymd !== s.ymd), pool.findIndex((_, k) => k !== i)].find((k) => k >= 0) ?? -1;
    pairs.push(j >= 0 ? [s, pool[j]] : [s]);
  });
  return pairs;
}

/**
 * One suggestion per key (a contact): the pairs in turn from `start` (a pair index); wraps around
 * only when there are more contacts than pairs. Returns the cursor for keys that show up later.
 */
export function assignSuggestions(keys: string[], pool: PoolSlot[], start = 0): { byKey: Record<string, string>; next: number } {
  const byKey: Record<string, string> = {};
  const pairs = suggestionPairs(pool);
  if (!pairs.length) return { byKey, next: start };
  let cursor = start;
  for (const key of keys) {
    if (key in byKey) continue;
    byKey[key] = suggestionText(pairs[cursor % pairs.length]);
    cursor += 1;
  }
  return { byKey, next: cursor };
}
