import { describe, it, vi, beforeEach, expect, Mock } from "vitest";

vi.mock("@/backend/services/db", () => {
  const m = () => ({ findUnique: vi.fn(), findFirst: vi.fn(), findMany: vi.fn(), create: vi.fn(), update: vi.fn(), upsert: vi.fn(), deleteMany: vi.fn(), createMany: vi.fn() });
  const db = { cycle: m(), member: m(), cycleMember: m(), week: m(), sector: m(), allocation: m(), experimentMember: m(), $transaction: vi.fn() };
  db.$transaction.mockImplementation(async (arg: unknown) => (typeof arg === "function" ? arg(db) : arg));
  return { default: db };
});

import prisma from "@/backend/services/db";
import { createMember, listMembers, memberAvatars, myGender, setMyGender, setRoles, updateMember } from "@/backend/services/members";
import { copyAllocations, removeAllocation, setAllocation } from "@/backend/services/allocations";

const db = prisma as unknown as Record<string, Record<string, Mock>>;
const active = { id: "c1", code: "26.2", status: "ACTIVE" };
const S = "s1", SUB = "s2";

beforeEach(() => { vi.clearAllMocks(); db.allocation.findFirst.mockResolvedValue(null); db.experimentMember.findFirst.mockResolvedValue(null); });

describe("members service", () => {
  it("lists with roles in the active cycle, login status and last seen", async () => {
    db.cycle.findFirst.mockResolvedValue(active);
    const seen = new Date("2026-11-29T12:00:00Z");
    db.member.findMany.mockResolvedValue([
      { id: "a", displayName: "Ana", userId: "u1", cycleMemberships: [{ roles: ["HUNTER"] }], user: { sessions: [{ updatedAt: seen }] } },
      { id: "b", displayName: "Bia", userId: null, cycleMemberships: [], user: null },
    ]);
    const { cycle, members } = await listMembers();
    expect(cycle.code).toBe("26.2");
    expect(members[0]).toMatchObject({ roles: ["HUNTER"], hasLoggedIn: true, lastSeenAt: seen });
    expect(members[1]).toMatchObject({ roles: [], hasLoggedIn: false, lastSeenAt: null });
    expect(members[0]).not.toHaveProperty("userId");
  });

  it("409 when there is no active cycle and no cycleId", async () => {
    db.cycle.findFirst.mockResolvedValue(null);
    await expect(listMembers()).rejects.toMatchObject({ status: 409 });
  });

  it("creates the person and their roles in the active cycle", async () => {
    db.cycle.findFirst.mockResolvedValue(active);
    db.member.create.mockResolvedValue({ id: "new" });
    await createMember({ email: "n@polijunior.com.br", displayName: "N", roles: ["HUNTER"] });
    expect(db.member.create).toHaveBeenCalledWith({ data: { email: "n@polijunior.com.br", displayName: "N" } });
    expect(db.cycleMember.create).toHaveBeenCalledWith({ data: { cycleId: "c1", memberId: "new", roles: ["HUNTER"] } });
  });

  it("creates without roles even with no active cycle", async () => {
    db.member.create.mockResolvedValue({ id: "new" });
    await createMember({ email: "n@polijunior.com.br", displayName: "N" });
    expect(db.cycle.findFirst).not.toHaveBeenCalled();
    expect(db.cycleMember.create).not.toHaveBeenCalled();
  });

  it("a GC cannot deactivate themselves", async () => {
    db.member.findUnique.mockResolvedValue({ id: "me" });
    await expect(updateMember("me", { active: false }, "me")).rejects.toMatchObject({ status: 409 });
    await updateMember("other", { active: false }, "me");
    expect(db.member.update).toHaveBeenCalledWith({ where: { id: "other" }, data: { active: false } });
  });

  it("setRoles upserts, removes on empty list, and protects the caller's GC role", async () => {
    db.cycle.findFirst.mockResolvedValue(active);
    db.member.findUnique.mockResolvedValue({ active: true });
    db.cycleMember.upsert.mockResolvedValue({ cycleId: "c1", memberId: "a", roles: ["HUNTER", "CN"] });

    await setRoles("a", ["HUNTER", "CN"], undefined, "me");
    expect(db.cycleMember.upsert).toHaveBeenCalledWith(expect.objectContaining({ create: { cycleId: "c1", memberId: "a", roles: ["HUNTER", "CN"] } }));

    await expect(setRoles("a", [], undefined, "me")).resolves.toEqual({ cycleId: "c1", memberId: "a", roles: [] });
    expect(db.cycleMember.deleteMany).toHaveBeenCalledWith({ where: { cycleId: "c1", memberId: "a" } });

    await expect(setRoles("me", ["CN"], undefined, "me")).rejects.toMatchObject({ status: 409 });
  });

  it("avatars: members with a linked user's https photo (B1c); the rest are left out", async () => {
    db.member.findMany.mockResolvedValue([
      { id: "a", user: { image: "https://lh3.googleusercontent.com/a/x=s96-c" } },
      { id: "b", user: { image: "http://insecure" } },
      { id: "c", user: null },
    ]);
    expect(await memberAvatars()).toEqual({ a: "https://lh3.googleusercontent.com/a/x=s96-c" });
    expect(db.member.findMany.mock.calls[0][0].where).toEqual({ user: { image: { not: null } } });
  });

  it("setRoles refuses a closed cycle and an inactive person", async () => {
    db.cycle.findUnique.mockResolvedValue({ ...active, status: "CLOSED" });
    await expect(setRoles("a", ["HUNTER"], "c0", null)).rejects.toMatchObject({ status: 409 });
    db.cycle.findFirst.mockResolvedValue(active);
    db.member.findUnique.mockResolvedValue({ active: false });
    await expect(setRoles("a", ["HUNTER"], undefined, null)).rejects.toMatchObject({ status: 400 });
  });

  it("sets only the caller's own gender; no member record → 409", async () => {
    db.member.update.mockResolvedValue({ gender: "FEMININO" });
    expect(await setMyGender("m1", "FEMININO")).toEqual({ gender: "FEMININO" });
    expect(db.member.update).toHaveBeenCalledWith({ where: { id: "m1" }, data: { gender: "FEMININO" }, select: { gender: true } });
    await expect(setMyGender(null, "MASCULINO")).rejects.toMatchObject({ status: 409 });
  });

  it("reads the caller's gender, null without a member record", async () => {
    db.member.findUnique.mockResolvedValue({ gender: "SEM_ARTIGO" });
    expect(await myGender("m1")).toBe("SEM_ARTIGO");
    expect(await myGender(null)).toBeNull();
  });
});

describe("allocations service", () => {
  const week = (over = {}) => ({ id: "w9", cycleId: "c1", cycle: active, ...over });

  it("allocates a hunter to a top-level sector and subsector", async () => {
    db.week.findUnique.mockResolvedValue(week());
    db.cycleMember.findUnique.mockResolvedValue({ roles: ["HUNTER"] });
    db.sector.findUnique.mockImplementation(({ where }: { where: { id: string } }) =>
      Promise.resolve(where.id === S ? { parentId: null, active: true } : { parentId: S, active: true }));
    await setAllocation("w9", "a", { sectorId: S, subsectorId: SUB });
    expect(db.allocation.upsert).toHaveBeenCalledWith(expect.objectContaining({ create: { weekId: "w9", memberId: "a", sectorId: S, subsectorId: SUB, experimentVariantId: null } }));
  });

  it("a new allocation gets the hunter's variant of an A/B test covering the week (experiment_member)", async () => {
    db.week.findUnique.mockResolvedValue(week({ number: 10 }));
    db.cycleMember.findUnique.mockResolvedValue({ roles: ["HUNTER"] });
    db.sector.findUnique.mockResolvedValue({ parentId: null, active: true });
    db.experimentMember.findFirst.mockResolvedValue({ variantId: "vA" });
    await setAllocation("w10", "a", { sectorId: S });
    expect(db.experimentMember.findFirst.mock.calls[0][0].where).toMatchObject({
      memberId: "a", experiment: { startWeek: { number: { lte: 10 } }, endWeek: { number: { gte: 10 } } },
    });
    expect(db.allocation.upsert.mock.calls[0][0].create.experimentVariantId).toBe("vA");
    expect(db.allocation.upsert.mock.calls[0][0].update).not.toHaveProperty("experimentVariantId"); // an existing allocation keeps its own
  });

  it("rejects non-prospectors, subsectors as sector, foreign subsectors and inactive sectors", async () => {
    db.week.findUnique.mockResolvedValue(week());
    db.cycleMember.findUnique.mockResolvedValue({ roles: ["CN"] });
    await expect(setAllocation("w9", "a", { sectorId: S })).rejects.toMatchObject({ status: 400 });

    db.cycleMember.findUnique.mockResolvedValue({ roles: ["INGRESSANTE"] });
    db.sector.findUnique.mockResolvedValueOnce({ parentId: "x", active: true });
    await expect(setAllocation("w9", "a", { sectorId: S })).rejects.toMatchObject({ status: 400 });

    db.sector.findUnique.mockResolvedValueOnce({ parentId: null, active: true }).mockResolvedValueOnce({ parentId: "other", active: true });
    await expect(setAllocation("w9", "a", { sectorId: S, subsectorId: SUB })).rejects.toMatchObject({ status: 400 });

    db.sector.findUnique.mockResolvedValueOnce({ parentId: null, active: false });
    await expect(setAllocation("w9", "a", { sectorId: S })).rejects.toMatchObject({ status: 400 });
    expect(db.allocation.upsert).not.toHaveBeenCalled();
  });

  it("refuses changes in a closed cycle; 404 when removing nothing", async () => {
    db.week.findUnique.mockResolvedValue(week({ cycle: { ...active, status: "CLOSED" } }));
    await expect(setAllocation("w9", "a", { sectorId: S })).rejects.toMatchObject({ status: 409 });
    db.week.findUnique.mockResolvedValue(week());
    db.allocation.deleteMany.mockResolvedValue({ count: 0 });
    await expect(removeAllocation("w9", "a")).rejects.toMatchObject({ status: 404 });
  });

  it("copies another week of the same cycle, replacing the target", async () => {
    db.week.findUnique.mockImplementation(({ where }: { where: { id: string } }) => Promise.resolve(week({ id: where.id })));
    db.allocation.findMany.mockResolvedValueOnce([{ memberId: "a", sectorId: S, subsectorId: null }]).mockResolvedValueOnce([]);
    await copyAllocations("w9", "w8");
    expect(db.allocation.deleteMany).toHaveBeenCalledWith({ where: { weekId: "w9" } });
    expect(db.allocation.createMany).toHaveBeenCalledWith({ data: [{ memberId: "a", sectorId: S, subsectorId: null, weekId: "w9", experimentVariantId: null }] });
  });

  it("copy takes each hunter's variant from the tests covering the target week, never from the source", async () => {
    db.week.findUnique.mockImplementation(({ where }: { where: { id: string } }) => Promise.resolve(week({ id: where.id })));
    db.allocation.findMany
      .mockResolvedValueOnce([{ memberId: "a", sectorId: S, subsectorId: null, experimentVariantId: "vOld" }, { memberId: "b", sectorId: S, subsectorId: null }]) // source
      .mockResolvedValueOnce([]);
    db.experimentMember.findFirst.mockImplementation(({ where }: { where: { memberId: string } }) => Promise.resolve(where.memberId === "a" ? { variantId: "vA" } : null));
    await copyAllocations("w9", "w8");
    expect(db.allocation.createMany.mock.calls[0][0].data.map((x: { memberId: string; experimentVariantId: string }) => [x.memberId, x.experimentVariantId])).toEqual([["a", "vA"], ["b", null]]);
  });

  it("refuses copying across cycles or onto itself", async () => {
    await expect(copyAllocations("w9", "w9")).rejects.toMatchObject({ status: 400 });
    db.week.findUnique.mockImplementation(({ where }: { where: { id: string } }) =>
      Promise.resolve(week({ id: where.id, cycleId: where.id === "w9" ? "c1" : "c0" })));
    await expect(copyAllocations("w9", "w1")).rejects.toMatchObject({ status: 400 });
  });
});
