import { addDays, isoDate } from "@/lib/date-only";
import type { WeekFields } from "../actions/cycles";
import type { Week } from "../actions/types";

// Pure helpers for the weeks editor (dates as "YYYY-MM-DD").

export type WeekDraft = WeekFields & { id: string; number: number };

export function toDraft(w: Week): WeekDraft {
  return {
    id: w.id, number: w.number,
    startsOn: isoDate(w.startsOn), endsOn: isoDate(w.endsOn), meetingOn: w.meetingOn ? isoDate(w.meetingOn) : null,
    companyTarget: w.companyTarget, atTarget: w.atTarget,
  };
}

/** Past week (ended before today): dates are locked on the server, targets can still change. */
export const isPast = (w: { endsOn: string }, today: string) => w.endsOn < today;

/** Same rule as the header (getCurrentPeriod): last week that has started, else the first. */
export function currentWeekId(weeks: { id: string; startsOn: string }[], today: string): string | null {
  const started = weeks.filter((w) => w.startsOn <= today);
  return (started.at(-1) ?? weeks[0])?.id ?? null;
}

const FIELDS = ["startsOn", "endsOn", "meetingOn", "companyTarget", "atTarget"] as const;

/** Only the fields that changed, per week, in week order (saved one at a time). */
export function changedWeeks(original: WeekDraft[], edited: WeekDraft[]): { id: string; number: number; changes: Partial<WeekFields> }[] {
  const byId = new Map(original.map((w) => [w.id, w]));
  return edited
    .map((w) => {
      const o = byId.get(w.id);
      const changes: Partial<WeekFields> = {};
      if (o) for (const f of FIELDS) if (w[f] !== o[f]) (changes as Record<string, unknown>)[f] = w[f];
      return { id: w.id, number: w.number, changes };
    })
    .filter((c) => Object.keys(c.changes).length > 0)
    .sort((a, b) => a.number - b.number);
}

/** "Criar S12 copiando S11": same targets, every date one week later. */
export function nextWeekFrom(last: WeekDraft): WeekFields {
  return {
    startsOn: addDays(last.startsOn, 7),
    endsOn: addDays(last.endsOn, 7),
    meetingOn: last.meetingOn ? addDays(last.meetingOn, 7) : null,
    companyTarget: last.companyTarget,
    atTarget: last.atTarget,
  };
}

/** First week of a cycle: its first five days (Mon–Fri when the cycle starts on a Monday). */
export function firstWeekOf(cycleStartsOn: string): WeekFields {
  const start = isoDate(cycleStartsOn);
  return { startsOn: start, endsOn: addDays(start, 4), meetingOn: start, companyTarget: null, atTarget: null };
}
