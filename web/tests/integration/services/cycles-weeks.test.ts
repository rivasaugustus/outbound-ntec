import { describe, it, vi, beforeEach, expect, Mock } from "vitest";

vi.mock("@/backend/services/db", () => ({
  default: {
    cycle: { findUnique: vi.fn(), findFirst: vi.fn(), update: vi.fn(), create: vi.fn(), delete: vi.fn() },
    cycleMember: { count: vi.fn(), findMany: vi.fn() },
    week: { findUnique: vi.fn(), findFirst: vi.fn(), create: vi.fn(), update: vi.fn(), delete: vi.fn() },
  },
}));

import prisma from "@/backend/services/db";
import { activateCycle, closeCycle, createCycle, deleteCycle, updateCycle } from "@/backend/services/cycles";
import { createWeek, deleteWeek, updateWeek } from "@/backend/services/weeks";

const d = (s: string) => new Date(`${s}T00:00:00.000Z`);
const cycle = (over = {}) => ({ id: "c1", code: "26.2", status: "ACTIVE", startsOn: d("2026-10-06"), endsOn: d("2026-12-19"), ...over });
const db = prisma as unknown as {
  cycle: Record<string, Mock>; week: Record<string, Mock>; cycleMember: Record<string, Mock>;
};

beforeEach(() => vi.clearAllMocks());

describe("cycles service", () => {
  it("creates as PLANNED", async () => {
    await createCycle({ code: "27.0", name: "Ciclo 27.0", kind: "CYCLE", startsOn: d("2027-02-01") });
    expect(db.cycle.create).toHaveBeenCalledWith({ data: expect.objectContaining({ status: "PLANNED" }) });
  });

  it("refuses to edit a closed cycle", async () => {
    db.cycle.findUnique.mockResolvedValue(cycle({ status: "CLOSED" }));
    await expect(updateCycle("c1", { name: "x" })).rejects.toMatchObject({ status: 409 });
    expect(db.cycle.update).not.toHaveBeenCalled();
  });

  it("activates only PLANNED and only when nothing else is active", async () => {
    db.cycle.findUnique.mockResolvedValue(cycle({ status: "ACTIVE" }));
    await expect(activateCycle("c1")).rejects.toMatchObject({ status: 409 });

    db.cycle.findUnique.mockResolvedValue(cycle({ status: "PLANNED" }));
    db.cycle.findFirst.mockResolvedValue({ code: "Hacka 26.2" });
    await expect(activateCycle("c1")).rejects.toMatchObject({ status: 409, message: expect.stringContaining("Hacka 26.2") });

    db.cycle.findFirst.mockResolvedValue(null);
    db.cycleMember.count.mockResolvedValue(0);
    await expect(activateCycle("c1")).rejects.toMatchObject({ status: 409, message: expect.stringContaining("GC") });

    db.cycleMember.count.mockResolvedValue(1);
    await activateCycle("c1");
    expect(db.cycle.update).toHaveBeenCalledWith({ where: { id: "c1" }, data: { status: "ACTIVE" } });
  });

  it("closes only the active cycle and stamps closedAt", async () => {
    db.cycle.findUnique.mockResolvedValue(cycle({ status: "PLANNED" }));
    await expect(closeCycle("c1")).rejects.toMatchObject({ status: 409 });
    db.cycle.findUnique.mockResolvedValue(cycle());
    await closeCycle("c1");
    expect(db.cycle.update).toHaveBeenCalledWith({ where: { id: "c1" }, data: { status: "CLOSED", closedAt: expect.any(Date) } });
  });

  it("deletes only an empty PLANNED cycle", async () => {
    db.cycle.findUnique.mockResolvedValue({ status: "ACTIVE", _count: { weeks: 0, members: 0 } });
    await expect(deleteCycle("c1")).rejects.toMatchObject({ status: 409 });
    db.cycle.findUnique.mockResolvedValue({ status: "PLANNED", _count: { weeks: 2, members: 0 } });
    await expect(deleteCycle("c1")).rejects.toMatchObject({ status: 409 });
    db.cycle.findUnique.mockResolvedValue({ status: "PLANNED", _count: { weeks: 0, members: 0 } });
    await deleteCycle("c1");
    expect(db.cycle.delete).toHaveBeenCalledWith({ where: { id: "c1" } });
  });

  it("404 when the cycle does not exist", async () => {
    db.cycle.findUnique.mockResolvedValue(null);
    await expect(closeCycle("nope")).rejects.toMatchObject({ status: 404 });
  });
});

describe("weeks service", () => {
  const week = (over = {}) => ({ id: "w1", cycleId: "c1", number: 8, startsOn: d("2026-11-24"), endsOn: d("2026-11-28"), cycle: cycle(), ...over });

  it("numbers the new week after the last one", async () => {
    db.cycle.findUnique.mockResolvedValue(cycle());
    db.week.findFirst.mockResolvedValue({ number: 8 });
    await createWeek("c1", { startsOn: d("2026-12-01"), endsOn: d("2026-12-05") });
    expect(db.week.create).toHaveBeenCalledWith({ data: expect.objectContaining({ number: 9, cycleId: "c1" }) });
  });

  it("starts at S01 in an empty cycle", async () => {
    db.cycle.findUnique.mockResolvedValue(cycle());
    db.week.findFirst.mockResolvedValue(null);
    await createWeek("c1", { startsOn: d("2026-10-06"), endsOn: d("2026-10-10") });
    expect(db.week.create).toHaveBeenCalledWith({ data: expect.objectContaining({ number: 1 }) });
  });

  it("rejects a week outside the cycle dates and in a closed cycle", async () => {
    db.cycle.findUnique.mockResolvedValue(cycle());
    await expect(createWeek("c1", { startsOn: d("2026-12-20"), endsOn: d("2026-12-24") })).rejects.toMatchObject({ status: 400 });
    db.cycle.findUnique.mockResolvedValue(cycle({ status: "CLOSED" }));
    await expect(createWeek("c1", { startsOn: d("2026-12-01"), endsOn: d("2026-12-05") })).rejects.toMatchObject({ status: 409 });
    expect(db.week.create).not.toHaveBeenCalled();
  });

  it("locks dates of past weeks but lets targets be corrected", async () => {
    db.week.findUnique.mockResolvedValue(week());
    const today = d("2026-12-02");
    await expect(updateWeek("w1", { startsOn: d("2026-11-23") }, today)).rejects.toMatchObject({ status: 409 });
    await updateWeek("w1", { atTarget: 11 }, today);
    expect(db.week.update).toHaveBeenCalledWith({ where: { id: "w1" }, data: { atTarget: 11 } });
  });

  it("validates a partial date change against the stored end date", async () => {
    db.week.findUnique.mockResolvedValue(week());
    await expect(updateWeek("w1", { startsOn: d("2026-11-29") }, d("2026-11-20"))).rejects.toMatchObject({ status: 400 });
  });

  it("a week must fit in one Monday→Sunday week (a Sunday start counted as the week before in the Competição)", async () => {
    db.week.findUnique.mockResolvedValue(week({ startsOn: d("2026-12-14"), endsOn: d("2026-12-18") }));
    await expect(updateWeek("w1", { startsOn: d("2026-12-13") }, d("2026-12-15"))).rejects.toMatchObject({ status: 400, message: expect.stringMatching(/segunda a domingo/) });
    await expect(updateWeek("w1", { startsOn: d("2026-12-11") }, d("2026-12-15"))).rejects.toMatchObject({ status: 400 });
    db.week.update.mockResolvedValue({});
    await updateWeek("w1", { startsOn: d("2026-12-15"), endsOn: d("2026-12-19") }, d("2026-12-15"));
    expect(db.week.update).toHaveBeenCalled();
    db.cycle.findUnique.mockResolvedValue(cycle());
    db.week.findFirst.mockResolvedValue({ number: 1 });
    await expect(createWeek("c1", { startsOn: d("2026-11-29"), endsOn: d("2026-12-04") })).rejects.toMatchObject({ status: 400 });
  });

  it("deletes only weeks that have not started", async () => {
    db.week.findUnique.mockResolvedValue(week());
    await expect(deleteWeek("w1", d("2026-11-24"))).rejects.toMatchObject({ status: 409 });
    await deleteWeek("w1", d("2026-11-23"));
    expect(db.week.delete).toHaveBeenCalledWith({ where: { id: "w1" } });
  });
});
