import { describe, it, vi, beforeEach, expect, Mock } from "vitest";

vi.mock("@/backend/services/db", () => {
  const m = () => ({ findUnique: vi.fn(), findFirst: vi.fn().mockResolvedValue(null), findMany: vi.fn().mockResolvedValue([]), create: vi.fn(), update: vi.fn(), updateMany: vi.fn(), delete: vi.fn() });
  const db = { member: m(), cadenceStep: m(), holiday: m(), orgConfig: m(), week: m(), cycleMember: m(), allocation: m(), experiment: m(), touch: m(), contactResponse: m(), at: m(), $transaction: vi.fn() };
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
};

beforeEach(() => {
  vi.clearAllMocks();
  for (const t of Object.values(db)) if (typeof t === "object") { t.findFirst?.mockResolvedValue(null); t.findMany?.mockResolvedValue([]); }
  db.orgConfig.findUnique.mockResolvedValue({ timezone: "America/Sao_Paulo" });
  db.week.findUnique.mockImplementation(async ({ where }: { where: { id: string } }) => ({ w9: W9, w10: W10 } as Record<string, unknown>)[where.id] ?? null);
  db.experiment.findUnique.mockResolvedValue(EXP);
});

describe("create / update / delete", () => {
  it("creates A and B, writes the variant on the chosen hunters' allocations and lists hunter-weeks still without one", async () => {
    db.experiment.create.mockResolvedValue({ id: "e1", variants: [{ id: "vA", label: "A" }, { id: "vB", label: "B" }] });
    db.cycleMember.findMany.mockResolvedValue([{ memberId: "ana" }, { memberId: "bruno" }]);
    db.week.findMany.mockImplementation(async ({ where }: { where: { number?: unknown } }) => (where.number ? [W9, W10] : []));
    db.allocation.findMany.mockImplementation(allocs([{ weekId: "w9", memberId: "ana" }, { weekId: "w10", memberId: "ana" }, { weekId: "w9", memberId: "bruno" }]));
    const r = await createExperiment({ name: "Abertura com pergunta", startWeekId: "w9", endWeekId: "w10", variants: { A: ["ana"], B: ["bruno"] } });
    expect(db.experiment.create.mock.calls[0][0].data.variants).toEqual({ create: [{ label: "A", sort: 0 }, { label: "B", sort: 1 }] });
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
    // chosen but not allocated in any test week: would be lost, so 400 naming the hunter
    db.member.findMany.mockResolvedValue([{ displayName: "Ana" }]);
    await expect(createExperiment({ name: "x", startWeekId: "w9", endWeekId: "w10", variants: { A: ["ana"], B: [] } })).rejects.toMatchObject({ status: 400, message: "Aloque Ana em uma semana do teste antes de colocá-lo numa variante" });
    db.allocation.findMany.mockImplementation(allocs([{ weekId: "w9", memberId: "ana" }]));
    db.allocation.findFirst.mockResolvedValue({ member: { displayName: "Ana" }, week: { number: 9 } });
    await expect(createExperiment({ name: "x", startWeekId: "w9", endWeekId: "w10", variants: { A: ["ana"], B: [] } })).rejects.toMatchObject({ status: 409, message: "Ana já está em outro teste A/B em S09" });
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
  it("hunters from the allocations; touch → reply → AT by variant; small sample", async () => {
    (cycles.getCurrentPeriod as Mock).mockResolvedValue({ cycle: { id: "c1" } });
    db.experiment.findMany.mockResolvedValue([EXP]);
    db.week.findMany.mockResolvedValue([W9, W10]);
    db.allocation.findMany.mockResolvedValue([
      { weekId: "w9", memberId: "ana", experimentVariantId: "vA", member: { displayName: "Ana" } },
      { weekId: "w10", memberId: "ana", experimentVariantId: "vA", member: { displayName: "Ana" } },
      { weekId: "w10", memberId: "bruno", experimentVariantId: "vB", member: { displayName: "Bruno" } },
    ]);
    db.touch.findMany.mockResolvedValue([
      { approachId: "a1", round: 1, step: 1, sentOn: d("2026-12-08"), approach: { memberId: "ana" } },
      { approachId: "b1", round: 1, step: 1, sentOn: d("2026-12-09"), approach: { memberId: "bruno" } }, // Bruno not in the test in w9
      { approachId: "b2", round: 1, step: 1, sentOn: d("2026-12-15"), approach: { memberId: "bruno" } },
    ]);
    db.contactResponse.findMany.mockResolvedValue([{ approachId: "a1", round: 1, originStep: 1, kind: "POSITIVE" }]);
    db.at.findMany.mockResolvedValue([{ approachId: "a1" }]);
    const { items: [e] } = await listExperiments({}, NOW);
    expect(db.touch.findMany.mock.calls[0][0].where).toMatchObject({ skipped: false, sentOn: { gte: d("2026-12-07"), lte: d("2026-12-18") }, approach: { memberId: { in: ["ana", "bruno"] } } });
    expect(e).toMatchObject({ phase: "during", startWeek: { number: 9 }, endWeek: { number: 10 }, smallSample: true });
    expect(e.variants.map((v) => [v.label, v.hunters.map((h) => h.name), v.weeksAllocated, v.templates, v.sent, v.positive, v.ats])).toEqual([["A", ["Ana"], 2, 2, 1, 1, 1], ["B", ["Bruno"], 1, 0, 1, 0, 0]]);
  });
});

describe("inheritedVariant", () => {
  it("the hunter's variant of a test covering the week; none → null", async () => {
    db.allocation.findFirst.mockResolvedValueOnce({ experimentVariantId: "vA" });
    expect(await inheritedVariant("w10", "ana")).toBe("vA");
    expect(await inheritedVariant("w10", "bruno")).toBeNull();
    expect(await inheritedVariant("nope", "ana")).toBeNull();
  });
});
