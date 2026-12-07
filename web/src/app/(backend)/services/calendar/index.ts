import prisma from "@/backend/services/db";
import { auth } from "@/auth";
import { loadCadenceContext } from "@/backend/services/queue/context";
import { availableSlots, slotDays, slotsText, slotStart, FIRST_HOUR, LAST_HOUR, type Busy } from "@/lib/outbound/slots";
import { notFound } from "@/utils/api/server/apiError";

// A6: available times for a hunter's AT, crossing their Google Calendar with the active cycle's CNs.
// Each person's own token (calendar.freebusy scope asked at login, refreshed by Better Auth); no
// domain-wide service account (user decision 2026-12-05).

const FREEBUSY_URL = "https://www.googleapis.com/calendar/v3/freeBusy";

/** The person's Google access token (refreshed if needed); null when there is none or it can't be refreshed. */
async function googleToken(userId: string): Promise<string | null> {
  const account = await prisma.account.findFirst({ where: { userId, providerId: "google" }, select: { id: true } });
  if (!account) return null;
  try {
    // no headers: the server reads this user's token, not the caller's
    const t = await auth.api.getAccessToken({ body: { accountId: account.id, userId } });
    return t?.accessToken ?? null;
  } catch {
    return null;
  }
}

/** Busy intervals of the person's primary calendar; null when it can't be read (no scope, revoked, error). */
export async function busyOf(userId: string | null, timeMin: Date, timeMax: Date, fetchImpl: typeof fetch = fetch): Promise<Busy> {
  if (!userId) return null;
  const token = await googleToken(userId);
  if (!token) return null;
  try {
    const res = await fetchImpl(FREEBUSY_URL, {
      method: "POST",
      headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
      body: JSON.stringify({ timeMin: timeMin.toISOString(), timeMax: timeMax.toISOString(), items: [{ id: "primary" }] }),
      signal: AbortSignal.timeout(10_000),
    });
    if (!res.ok) return null;
    const cal = (await res.json())?.calendars?.primary;
    if (!cal || cal.errors?.length || !Array.isArray(cal.busy)) return null;
    return cal.busy as { start: string; end: string }[];
  } catch {
    return null;
  }
}

export async function getAvailability(hunterId: string, now = new Date(), fetchImpl: typeof fetch = fetch) {
  const ctx = await loadCadenceContext(now);
  const hunter = await prisma.member.findUnique({ where: { id: hunterId }, select: { id: true, displayName: true, userId: true } });
  if (!hunter) throw notFound("Pessoa");
  const cycle = await prisma.cycle.findFirst({ where: { status: "ACTIVE" }, select: { id: true } });
  const cnRows = cycle
    ? await prisma.cycleMember.findMany({
      where: { cycleId: cycle.id, roles: { has: "CN" }, memberId: { not: hunterId }, member: { active: true } },
      select: { member: { select: { id: true, displayName: true, userId: true } } },
    })
    : [];
  const cnMembers = cnRows.map((r) => r.member).sort((a, b) => a.displayName.localeCompare(b.displayName));

  const days = slotDays(ctx.today, ctx.holidays);
  const timeMin = slotStart(days[0], FIRST_HOUR, ctx.timezone);
  const timeMax = slotStart(days.at(-1)!, LAST_HOUR, ctx.timezone);
  const [hunterBusy, ...cnBusy] = await Promise.all([hunter, ...cnMembers].map((m) => busyOf(m.userId, timeMin, timeMax, fetchImpl)));
  const cns = cnMembers.map((m, i) => ({ memberId: m.id, name: m.displayName, calendar: cnBusy[i] !== null }));

  const slotDaysList = hunterBusy === null ? [] : availableSlots({
    days, timezone: ctx.timezone, now, hunter: hunterBusy, cns: cnMembers.map((m, i) => ({ memberId: m.id, busy: cnBusy[i] })),
  });
  return {
    today: ctx.today, timezone: ctx.timezone, from: days[0], to: days.at(-1)!,
    hunter: { memberId: hunter.id, name: hunter.displayName, calendar: hunterBusy !== null },
    cns,
    days: slotDaysList,
    /** every available slot, ready to paste (the screen lets the hunter pick fewer) */
    text: slotsText(slotDaysList.map((d) => ({ ymd: d.ymd, hours: d.slots.map((s) => s.hour) }))),
  };
}
