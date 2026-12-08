import { describe, it, vi, beforeEach, expect, Mock } from "vitest";

vi.mock("@/backend/services/db", () => ({
  default: {
    member: { findUnique: vi.fn() },
    cycle: { count: vi.fn(), findUnique: vi.fn(), findFirst: vi.fn() },
    week: { findFirst: vi.fn() },
  },
}));

import prisma from "@/backend/services/db";
import { getAccess } from "@/backend/services/auth/access";
import { getCurrentPeriod } from "@/backend/services/cycles";

const db = prisma as unknown as Record<string, Record<string, Mock>>;
const d = (s: string) => new Date(`${s}T00:00:00.000Z`);
const ms = (cycleId: string, status: string, roles: string[]) => ({ cycleId, roles, cycle: { status, startsOn: d("2026-01-01") } });

beforeEach(() => vi.clearAllMocks());

describe("getAccess", () => {
  it("uses the active cycle's roles when there is one", async () => {
    // ordered by cycle start desc: planned 27.0 first, active 26.2 second
    db.member.findUnique.mockResolvedValue({ id: "m", isAdmin: false, active: true, cycleMemberships: [ms("c27", "PLANNED", ["HUNTER"]), ms("c26", "ACTIVE", ["LO", "CN"])] });
    expect(await getAccess("u")).toEqual({ memberId: "m", isAdmin: false, cycleId: "c26", roles: ["LO", "CN"] });
  });

  it("someone with no role in the active cycle gets no roles (not last cycle's)", async () => {
    db.member.findUnique.mockResolvedValue({ id: "m", isAdmin: false, active: true, cycleMemberships: [ms("c25", "CLOSED", ["HUNTER"])] });
    db.cycle.count.mockResolvedValue(1);
    expect(await getAccess("u")).toMatchObject({ cycleId: null, roles: [] });
  });

  it("between cycles: falls back to the most recent cycle with a role", async () => {
    db.member.findUnique.mockResolvedValue({ id: "m", isAdmin: false, active: true, cycleMemberships: [ms("c27", "PLANNED", ["GC"]), ms("c26", "CLOSED", ["LO"])] });
    db.cycle.count.mockResolvedValue(0);
    expect(await getAccess("u")).toMatchObject({ cycleId: "c27", roles: ["GC"] });
  });

  it("inactive or unknown member → no access", async () => {
    db.member.findUnique.mockResolvedValue({ id: "m", isAdmin: true, active: false, cycleMemberships: [] });
    expect(await getAccess("u")).toEqual({ memberId: null, isAdmin: false, cycleId: null, roles: [] });
    db.member.findUnique.mockResolvedValue(null);
    expect((await getAccess("u")).roles).toEqual([]);
  });
});

describe("getCurrentPeriod", () => {
  const cycle = { id: "c26", code: "26.2", name: "Ciclo 26.2", kind: "CYCLE", status: "ACTIVE" };

  it("returns the last started week (weekend keeps Friday's week)", async () => {
    db.cycle.findUnique.mockResolvedValue(cycle);
    db.week.findFirst.mockResolvedValueOnce({ id: "w8", number: 8 });
    const r = await getCurrentPeriod("c26", d("2026-11-29"));
    expect(r.week?.number).toBe(8);
    expect(db.week.findFirst).toHaveBeenCalledWith(expect.objectContaining({ where: { cycleId: "c26", startsOn: { lte: d("2026-11-29") } }, orderBy: { number: "desc" } }));
  });

  it("before the first week: the first week", async () => {
    db.cycle.findUnique.mockResolvedValue(cycle);
    db.week.findFirst.mockResolvedValueOnce(null).mockResolvedValueOnce({ id: "w1", number: 1 });
    expect((await getCurrentPeriod("c26", d("2026-10-01"))).week?.number).toBe(1);
  });

  it("without a cycle id uses the active cycle; none → nulls", async () => {
    db.cycle.findFirst.mockResolvedValue(null);
    expect(await getCurrentPeriod(null)).toEqual({ cycle: null, week: null });
    expect(db.cycle.findFirst).toHaveBeenCalledWith(expect.objectContaining({ where: { status: "ACTIVE" } }));
  });
});
