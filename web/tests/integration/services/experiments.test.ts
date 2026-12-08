import { describe, it, vi, beforeEach, expect, Mock } from "vitest";

vi.mock("@/backend/services/db", () => {
  const m = () => ({ findUnique: vi.fn(), findFirst: vi.fn().mockResolvedValue(null), findMany: vi.fn().mockResolvedValue([]), create: vi.fn(), update: vi.fn(), updateMany: vi.fn(), delete: vi.fn(), deleteMany: vi.fn(), createMany: vi.fn() });
  const db = { member: m(), cadenceStep: m(), holiday: m(), orgConfig: m(), week: m(), cycleMember: m(), allocation: m(), experiment: m(), experimentMember: m(), touch: m(), contactResponse: m(), at: m(), $transaction: vi.fn() };
  db.$transaction.mockImplementation(async (arg: unknown) => (typeof arg === "function" ? arg(db) : arg));
  return { default: db };
});
vi.mock("@/backend/services/cycles", () => ({ getCurrentPeriod: vi.fn() }));

import prisma from "@/backend/services/db";
import * as cycles from "@/backend/services/cycles";
import { createExperiment, deleteExperiment, inheritedVariant, listExperiments, updateExperiment } from "@/backend/services/experiments";

const db = prisma as unknown as Record<string, Record<string, Mock>>;
const NOW = new Date("2026-12-16T15:00:00Z");
const d = (ymd: string) => new Date(`${ymd}T00:00:00.000Z`);
const fri = (mon: string) => new Date(d(mon).getTime() + 4 * 864e5);
const W = (id: string, number: number, startsOn: string, o: object = {}) => ({ id, number, startsOn: d(startsOn), endsOn: fri(startsOn), cycleId: "c1", cycle: { status: "ACTIVE", code: "26.2" }, ...o });
// allocations of the test weeks, filtered like the service asks
const allocs = (rows: { weekId: string; memberId: string }[]) => async ({ where }: { where: { memberId?: { in: string[] } } }) =>
  rows.filter((r) => !where.memberId || where.memberId.in.includes(r.memberId));
const W9 = W("w9", 9, "2026-12-07"), W10 = W("w10", 10, "2026-12-14");
const EXP = {
  id: "e1", name: "Abertura com pergunta", description: null, status: "RUNNING", conclusion: null, createdAt: d("2026-12-01"),
  startWeek: W9, endWeek: W10, variants: [{ id: "vA", label: "A", _count: { templates: 2 } }, { id: "vB", label: "B", _count: { templates: 0 } }],
  members: [{ memberId: "ana", variantId: "vA", member: { displayName: "Ana" } }, { memberId: "bruno", variantId: "vB", member: { displayName: "Bruno" } }],
};

beforeEach(() => {
  vi.clearAllMocks();
  for (const t of Object.values(db)) if (typeof t === "object") { t.findFirst?.mockResolvedValue(null); t.findMany?.mockResolvedValue([]); }
  db.orgConfig.findUnique.mockResolvedValue({ timezone: "America/Sao_Paulo" });
  db.week.findUnique.mockImplementation(async ({ where }: { where: { id: string } }) => ({ w9: W9, w10: W10 } as Record<string, unknown>)[where.id] ?? null);
  db.experiment.findUnique.mockResolvedValue(EXP);
});

describe("create / update / delete", () => {
  it("creates A and B, saves the hunters (experiment_member), writes the variant on their allocations and lists hunter-weeks still without one", async () => {
    db.experiment.create.mockResolvedValue({ id: "e1", variants: [{ id: "vA", label: "A" }, { id: "vB", label: "B" }] });
    db.cycleMember.findMany.mockResolvedValue([{ memberId: "ana" }, { memberId: "bruno" }]);
    db.week.findMany.mockImplementation(async ({ where }: { where: { number?: unknown } }) => (where.number ? [W9, W10] : []));
    db.allocation.findMany.mockImplementation(allocs([{ weekId: "w9", memberId: "ana" }, { weekId: "w10", memberId: "ana" }, { weekId: "w9", memberId: "bruno" }]));
    const r = await createExperiment({ name: "Abertura com pergunta", startWeekId: "w9", endWeekId: "w10", variants: { A: ["ana"], B: ["bruno"] } });
    expect(db.experiment.create.mock.calls[0][0].data.variants).toEqual({ create: [{ label: "A", sort: 0 }, { label: "B", sort: 1 }] });
    expect(db.experimentMember.deleteMany).toHaveBeenCalledWith({ where: { experimentId: "e1" } });
    expect(db.experimentMember.createMany).toHaveBeenCalledWith({ data: [{ experimentId: "e1", variantId: "vA", memberId: "ana" }, { experimentId: "e1", variantId: "vB", memberId: "bruno" }] });
    expect(db.allocation.updateMany.mock.calls[0][0]).toEqual({ where: { experimentVariantId: { in: ["vA", "vB"] } }, data: { experimentVariantId: null } });
    expect(db.allocation.updateMany.mock.calls[1][0]).toEqual({ where: { weekId: { in: ["w9", "w10"] }, memberId: { in: ["ana"] } }, data: { experimentVariantId: "vA" } });
    expect(r.missing).toEqual([{ weekNumber: 10, memberId: "bruno" }]); // inherits when allocated
  });
  it("refuses weeks out of order or of two cycles, non-prospectors and a hunter already in another test", async () => {
    await expect(createExperiment({ name: "x", startWeekId: "w10", endWeekId: "w9", variants: { A: [], B: [] } })).rejects.toMatchObject({ status: 400 });
    db.week.findUnique.mockImplementation(async ({ where }: { where: { id: string } }) => (where.id === "w9" ? W9 : W("w10", 10, "2026-12-14", { cycleId: "c2" })));
    await expect(createExperiment({ name: "x", startWeekId: "w9", endWeekId: "w10", variants: { A: [], B: [] } })).rejects.toMatchObject({ status: 400 });
    db.week.findUnique.mockImplementation(async ({ where }: { where: { id: string } }) => ({ w9: W9, w10: W10 } as Record<string, unknown>)[where.id]);
    db.experiment.create.mockResolvedValue({ id: "e2", variants: [{ id: "xA", label: "A" }, { id: "xB", label: "B" }] });
    db.cycleMember.findMany.mockResolvedValue([]);
    await expect(createExperiment({ name: "x", startWeekId: "w9", endWeekId: "w10", variants: { A: ["cn"], B: [] } })).rejects.toMatchObject({ status: 400 });
    db.cycleMember.findMany.mockResolvedValue([{ memberId: "ana" }]);
    db.week.findMany.mockResolvedValue([W9, W10]);
    db.experimentMember.findFirst.mockResolvedValue({ member: { displayName: "Ana" }, experiment: { name: "Assinatura curta" } });
    await expect(createExperiment({ name: "x", startWeekId: "w9", endWeekId: "w10", variants: { A: ["ana"], B: [] } })).rejects.toMatchObject({ status: 409, message: 'Ana já está no teste A/B "Assinatura curta" em semanas que se cruzam com estas' });
    // overlap = another test of the cycle whose weeks cross S09–S10
    expect(db.experimentMember.findFirst.mock.calls[0][0].where).toMatchObject({ memberId: { in: ["ana"] }, experimentId: { not: "e2" }, experiment: { startWeek: { cycleId: "c1", number: { lte: 10 } }, endWeek: { number: { gte: 9 } } } });
  });
  it("set up before allocating (user decision 2026-12-06): a hunter with no allocation yet is saved and listed as missing", async () => {
    db.experiment.create.mockResolvedValue({ id: "e3", variants: [{ id: "vA", label: "A" }, { id: "vB", label: "B" }] });
    db.cycleMember.findMany.mockResolvedValue([{ memberId: "ana" }]);
    db.week.findMany.mockResolvedValue([W9, W10]);
    const r = await createExperiment({ name: "x", startWeekId: "w9", endWeekId: "w10", variants: { A: ["ana"], B: [] } });
    expect(db.experimentMember.createMany).toHaveBeenCalledWith({ data: [{ experimentId: "e3", variantId: "vA", memberId: "ana" }] });
    expect(r.missing).toEqual([{ weekNumber: 9, memberId: "ana" }, { weekNumber: 10, memberId: "ana" }]);
  });
  it("after the cycle closes: conclusion and status still editable, weeks and hunters not", async () => {
    const closed = { ...EXP, startWeek: { ...W9, cycle: { status: "CLOSED", code: "26.2" } }, endWeek: { ...W10, cycle: { status: "CLOSED", code: "26.2" } } };
    db.experiment.findUnique.mockResolvedValue(closed);
    db.week.findUnique.mockImplementation(async ({ where }: { where: { id: string } }) => (where.id === "w9" ? closed.startWeek : closed.endWeek));
    await updateExperiment("e1", { status: "FINISHED", conclusion: "A venceu" });
    expect(db.experiment.update.mock.calls[0][0].data).toEqual({ status: "FINISHED", conclusion: "A venceu" });
    await expect(updateExperiment("e1", { variants: { A: [], B: [] }, status: "RUNNING" })).rejects.toMatchObject({ status: 409 });
  });
  it("a finished test keeps its weeks and hunters (conclusion still editable); delete only without own templates", async () => {
    db.experiment.findUnique.mockResolvedValue({ ...EXP, status: "FINISHED" });
    await expect(updateExperiment("e1", { variants: { A: [], B: [] } })).rejects.toMatchObject({ status: 409 });
    await updateExperiment("e1", { conclusion: "B venceu na taxa de resposta" });
    expect(db.experiment.update.mock.calls[0][0].data).toMatchObject({ conclusion: "B venceu na taxa de resposta" });
    expect(db.allocation.updateMany).not.toHaveBeenCalled();
    db.experiment.findUnique.mockResolvedValue({ id: "e1", variants: [{ _count: { templates: 2 } }] });
    await expect(deleteExperiment("e1")).rejects.toMatchObject({ status: 409 });
    db.experiment.findUnique.mockResolvedValue({ id: "e1", variants: [{ _count: { templates: 0 } }] });
    expect(await deleteExperiment("e1")).toEqual({ deleted: "e1" });
  });
});

describe("list with the comparison", () => {
  it("hunters from experiment_member; touch → reply → AT by the variant of the contact's lot week; small sample", async () => {
    (cycles.getCurrentPeriod as Mock).mockResolvedValue({ cycle: { id: "c1" } });
    db.experiment.findMany.mockResolvedValue([EXP]);
    db.week.findMany.mockResolvedValue([W9, W10]);
    db.allocation.findMany.mockResolvedValue([
      { weekId: "w9", memberId: "ana", experimentVariantId: "vA" },
      { weekId: "w10", memberId: "ana", experimentVariantId: "vA" },
      { weekId: "w10", memberId: "bruno", experimentVariantId: "vB" },
    ]);
    const ap = (id: string, memberId: string, weekId: string | null, prospectedOn = "2026-12-08") => ({ id, memberId, cycleId: "c1", companyProspection: { weekId, prospectedOn: d(prospectedOn) } });
    db.touch.findMany.mockResolvedValue([
      { approachId: "a1", round: 1, step: 1, approach: ap("a1", "ana", "w9") },
      { approachId: "b1", round: 1, step: 1, approach: ap("b1", "bruno", "w9") }, // Bruno not in the test in w9
      { approachId: "b2", round: 1, step: 1, approach: ap("b2", "bruno", null, "2026-12-15") }, // no weekId: the week of the day (w10)
    ]);
    db.contactResponse.findMany.mockResolvedValue([{ approachId: "a1", round: 1, originStep: 1, kind: "POSITIVE" }]);
    db.at.findMany.mockResolvedValue([{ approachId: "a1" }]);
    const { items: [e] } = await listExperiments({}, NOW);
    expect(db.touch.findMany.mock.calls[0][0].where).toMatchObject({
      skipped: false,
      approach: {
        memberId: { in: ["ana", "bruno"] }, cycleId: "c1",
        companyProspection: { OR: [{ weekId: { in: ["w9", "w10"] } }, { weekId: null, prospectedOn: { gte: d("2026-12-07"), lte: d("2026-12-18") } }] },
      },
    });
    expect(e).toMatchObject({ phase: "during", startWeek: { number: 9 }, endWeek: { number: 10 }, smallSample: true });
    expect(e.variants.map((v) => [v.label, v.hunters.map((h) => h.name), v.weeksAllocated, v.templates, v.sent, v.positive, v.ats])).toEqual([["A", ["Ana"], 2, 2, 1, 1, 1], ["B", ["Bruno"], 1, 0, 1, 0, 0]]);
  });
});

describe("inheritedVariant", () => {
  it("the hunter's variant of a test covering the week; none → null", async () => {
    db.experimentMember.findFirst.mockResolvedValueOnce({ variantId: "vA" });
    expect(await inheritedVariant("w10", "ana")).toBe("vA");
    expect(db.experimentMember.findFirst.mock.calls[0][0].where).toEqual({ memberId: "ana", experiment: { startWeek: { cycleId: "c1", number: { lte: 10 } }, endWeek: { number: { gte: 10 } } } });
    expect(await inheritedVariant("w10", "bruno")).toBeNull();
    expect(await inheritedVariant("nope", "ana")).toBeNull();
  });
});
