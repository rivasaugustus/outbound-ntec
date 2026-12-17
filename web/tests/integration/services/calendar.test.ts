import { describe, it, vi, beforeEach, expect, Mock } from "vitest";

vi.mock("@/backend/services/db", () => {
  const m = () => ({ findUnique: vi.fn(), findFirst: vi.fn(), findMany: vi.fn() });
  return { default: { member: m(), cycle: m(), cycleMember: m(), account: m() } };
});
vi.mock("@/backend/services/queue/context", () => ({
  loadCadenceContext: vi.fn(async () => ({ today: "2026-12-15", timezone: "America/Sao_Paulo", holidays: new Set<string>(), steps: [] })),
}));

import prisma from "@/backend/services/db";
import { auth } from "@/auth";
import { busyOf, getAvailability } from "@/backend/services/calendar";

const db = prisma as unknown as Record<string, Record<string, Mock>>;
const getAccessToken = auth.api.getAccessToken as unknown as Mock;
const NOW = new Date("2026-12-15T12:30:00Z"); // 9h30 in São Paulo
const iso = (h: number, day = "2026-12-15") => new Date(`${day}T${String(h + 3).padStart(2, "0")}:00:00Z`).toISOString(); // local hour → UTC

/** Google free/busy per user id (via the token), or an HTTP status. */
function google(byUser: Record<string, { start: string; end: string }[] | number>) {
  return vi.fn(async (_url: string, init: RequestInit) => {
    const user = String((init.headers as Record<string, string>).Authorization).replace("Bearer tok-", "");
    const r = byUser[user];
    if (typeof r === "number") return new Response("{}", { status: r });
    return new Response(JSON.stringify({ calendars: { primary: { busy: r ?? [] } } }), { status: 200 });
  }) as unknown as typeof fetch;
}

beforeEach(() => {
  vi.clearAllMocks();
  db.account.findFirst.mockImplementation(({ where }: { where: { userId: string } }) => Promise.resolve({ id: `acc-${where.userId}` }));
  getAccessToken.mockImplementation(({ body }: { body: { userId: string } }) => Promise.resolve({ accessToken: `tok-${body.userId}` }));
  db.member.findUnique.mockResolvedValue({ id: "h", displayName: "Hugo", userId: "uh" });
  db.cycle.findFirst.mockResolvedValue({ id: "c1" });
  db.cycleMember.findMany.mockResolvedValue([
    { member: { id: "cb", displayName: "Bia", userId: "ub" } },
    { member: { id: "ca", displayName: "Ana", userId: "ua" } },
    { member: { id: "cz", displayName: "Zeca", userId: null } }, // never logged in
  ]);
});

describe("calendar service (A6)", () => {
  it("crosses the hunter with the active cycle's CNs (other than the hunter); CNs without calendar are unavailable", async () => {
    const fetchImpl = google({ uh: [{ start: iso(10), end: iso(12) }], ua: [{ start: iso(8), end: iso(18) }], ub: 403 });
    const r = await getAvailability("h", NOW, fetchImpl);
    expect(db.cycleMember.findMany.mock.calls[0][0].where).toMatchObject({ cycleId: "c1", roles: { has: "CN" }, memberId: { not: "h" } });
    expect(r.hunter).toEqual({ memberId: "h", name: "Hugo", calendar: true });
    expect(r.cns).toEqual([{ memberId: "ca", name: "Ana", calendar: true }, { memberId: "cb", name: "Bia", calendar: false }, { memberId: "cz", name: "Zeca", calendar: false }]);
    expect(r.from).toBe("2026-12-15");
    expect(r.days).toHaveLength(10);
    expect(r.days[0].slots).toEqual([]); // Ana busy all day, Bia and Zeca unreadable
    // the token is read for each user by account id, without the caller's session
    expect(getAccessToken).toHaveBeenCalledWith({ body: { accountId: "acc-ua", userId: "ua" } });
    const body = JSON.parse(((fetchImpl as unknown as Mock).mock.calls[0][1] as RequestInit).body as string);
    expect(body).toMatchObject({ items: [{ id: "primary" }], timeMin: iso(8), timeMax: "2026-12-30T21:00:00.000Z" }); // 10th business day (24/12 and 25/12 skipped), 18h
  });

  it("available slots and the copied text", async () => {
    const fetchImpl = google({ uh: [{ start: iso(10), end: iso(12) }], ua: [{ start: iso(8), end: iso(14) }], ub: [{ start: iso(14), end: iso(18) }] });
    const r = await getAvailability("h", NOW, fetchImpl);
    expect(r.days[0].slots.map((s) => [s.hour, s.cns])).toEqual([[12, ["cb"]], [13, ["cb"]], [14, ["ca"]], [15, ["ca"]], [16, ["ca"]], [17, ["ca"]]]);
    expect(r.text.startsWith("terça (15/12) às 12h, 13h, 14h, 15h, 16h ou 17h; quarta (16/12) às 8h, 9h")).toBe(true);
  });

  it("no hunter calendar → no slots (the screen asks for a new login); no active cycle → no CNs", async () => {
    getAccessToken.mockRejectedValueOnce(new Error("refresh failed"));
    const r = await getAvailability("h", NOW, google({}));
    expect(r.hunter.calendar).toBe(false);
    expect(r.days).toEqual([]);
    expect(r.text).toBe("");
    db.cycle.findFirst.mockResolvedValue(null);
    expect((await getAvailability("h", NOW, google({}))).cns).toEqual([]);
  });

  it("busyOf: null without a user, a Google account, a token, or on errors", async () => {
    const t0 = new Date(), t1 = new Date();
    expect(await busyOf(null, t0, t1, google({}))).toBeNull();
    db.account.findFirst.mockResolvedValueOnce(null);
    expect(await busyOf("ux", t0, t1, google({}))).toBeNull();
    getAccessToken.mockResolvedValueOnce(null);
    expect(await busyOf("ux", t0, t1, google({}))).toBeNull();
    expect(await busyOf("ux", t0, t1, google({ ux: 401 }))).toBeNull();
    const errors = vi.fn(async () => new Response(JSON.stringify({ calendars: { primary: { errors: [{ reason: "notFound" }] } } }))) as unknown as typeof fetch;
    expect(await busyOf("ux", t0, t1, errors)).toBeNull();
    expect(await busyOf("ux", t0, t1, google({ ux: [] }))).toEqual([]);
  });

  it("busyOf: all-day events (trips marked free, which freeBusy skips) block their whole days; events unreadable → freeBusy only", async () => {
    const t0 = new Date("2026-12-15T11:00:00Z"), t1 = new Date("2026-12-31T21:00:00Z");
    const items = [
      { start: { date: "2026-12-27" }, end: { date: "2026-12-30" } }, // trip 27–29
      { start: { date: "2026-12-21" }, end: { date: "2026-12-22" }, eventType: "workingLocation" },
      { start: { date: "2026-12-22" }, end: { date: "2026-12-23" }, attendees: [{ self: true, responseStatus: "declined" }] },
      { start: { dateTime: "2026-12-16T13:00:00Z" }, end: { dateTime: "2026-12-16T14:00:00Z" } },
    ];
    const fetchImpl = vi.fn(async (url: string) => new Response(JSON.stringify(
      url.includes("/events") ? { items } : { calendars: { primary: { busy: [{ start: iso(10), end: iso(11) }] } } },
    ))) as unknown as typeof fetch;
    expect(await busyOf("ux", t0, t1, fetchImpl, "America/Sao_Paulo")).toEqual([
      { start: iso(10), end: iso(11) },
      { start: "2026-12-27T03:00:00.000Z", end: "2026-12-30T03:00:00.000Z" },
    ]);
    const noScope = vi.fn(async (url: string) => url.includes("/events")
      ? new Response("{}", { status: 403 })
      : new Response(JSON.stringify({ calendars: { primary: { busy: [] } } }))) as unknown as typeof fetch;
    expect(await busyOf("ux", t0, t1, noScope)).toEqual([]);
  });

  it("404 for an unknown person", async () => {
    db.member.findUnique.mockResolvedValue(null);
    await expect(getAvailability("x", NOW, google({}))).rejects.toMatchObject({ status: 404 });
  });
});
