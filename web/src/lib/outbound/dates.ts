/** Calendar date ("today") in the org timezone, as a UTC-midnight Date (matches Postgres `date`). */
export function todayInTimezone(timezone = "America/Sao_Paulo", now = new Date()): Date {
  const ymd = new Intl.DateTimeFormat("en-CA", { timeZone: timezone, year: "numeric", month: "2-digit", day: "2-digit" }).format(now);
  return new Date(`${ymd}T00:00:00.000Z`);
}

/** Inclusive range check on date-only values. */
export function isWithin(date: Date, startsOn: Date, endsOn: Date | null): boolean {
  return date >= startsOn && (endsOn === null || date <= endsOn);
}

/** "YYYY-MM-DD" → UTC-midnight Date (a Postgres `date`). */
export const ymdDate = (ymd: string) => new Date(`${ymd.slice(0, 10)}T00:00:00.000Z`);
