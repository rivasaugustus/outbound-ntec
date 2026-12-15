// Dates from the API are date-only values serialized as "YYYY-MM-DDT00:00:00.000Z". Never format
// them through `new Date()` in the browser: in São Paulo that shows the previous day. Slice instead.

/** "2026-11-24T00:00:00.000Z" → "2026-11-24" (for <input type="date"> and comparisons). */
export const isoDate = (iso: string) => iso.slice(0, 10);

/** "2026-11-24…" → "24/11". */
export const ddmm = (iso: string) => `${iso.slice(8, 10)}/${iso.slice(5, 7)}`;

/** "2026-11-24…" → "24/11/2026". */
export const ddmmyyyy = (iso: string) => `${ddmm(iso)}/${iso.slice(0, 4)}`;

/** Adds days to a "YYYY-MM-DD" date, in UTC (no timezone drift). */
export function addDays(ymd: string, days: number): string {
  const d = new Date(`${ymd}T00:00:00.000Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

/** addDays for a "today" that comes from the API and is "" while it loads (dialogs mount before data). */
export const addDaysOrEmpty = (ymd: string, days: number) => (ymd ? addDays(ymd, days) : "");

/** Today in São Paulo as "YYYY-MM-DD". */
export function todayYmd(timezone = "America/Sao_Paulo", now = new Date()): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: timezone, year: "numeric", month: "2-digit", day: "2-digit" }).format(now);
}

/** A timestamp (not a date-only value) shown as dd/mm in São Paulo time. */
export const ddmmAt = (iso: string, timezone = "America/Sao_Paulo") => ddmm(todayYmd(timezone, new Date(iso)));

/** The instant a local day starts (00:00 in `timezone`), for filtering timestamps by business day. */
export function dayStartUtc(ymd: string, timezone = "America/Sao_Paulo"): Date {
  const fmt = new Intl.DateTimeFormat("en-US", { timeZone: timezone, hourCycle: "h23", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", second: "2-digit" });
  const offset = (t: number) => {
    const p = Object.fromEntries(fmt.formatToParts(t).map((x) => [x.type, x.value]));
    return Date.UTC(+p.year, +p.month - 1, +p.day, +p.hour, +p.minute, +p.second) - t;
  };
  const guess = Date.parse(`${ymd.slice(0, 10)}T00:00:00.000Z`);
  return new Date(guess - offset(guess - offset(guess)));
}
