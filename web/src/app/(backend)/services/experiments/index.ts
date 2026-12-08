import prisma from "@/backend/services/db";
import type { Prisma } from "@/generated/prisma/client";
import type { CreateExperimentInput, UpdateExperimentInput } from "@/backend/schemas";
import { getCurrentPeriod } from "@/backend/services/cycles";
import { loadCadenceContext, ymdOf } from "@/backend/services/queue/context";
import { ymdDate } from "@/lib/outbound/dates";
import { compareVariants, SMALL_SAMPLE_ATS } from "@/lib/outbound/ab-test";
import { lotSelect, lotWeeksOf } from "@/backend/services/weeks/lot";
import { ApiError, conflict, notFound } from "@/utils/api/server/apiError";

// Testes A/B (A5d, B15): the LO's tests over weeks of one cycle, variants A and B. The hunters of a
// variant live in experiment_member (A5e, user decision 2026-12-06: tests are set up before the
// weeks are allocated). The test weeks are PROSPECTION weeks: the contacts of the companies prospected
// in them get the variant for their whole cadence (lot, lib/outbound/lot.ts). Their allocations in the test's weeks carry the variant
// (allocation.experimentVariantId, what the queue uses): written when the test is saved and when a
// hunter is allocated later (allocations service). The comparison: lib/outbound/ab-test.ts.

const PROSPECTOR_ROLES = ["HUNTER", "INGRESSANTE"];
const weekSel = { select: { id: true, number: true, startsOn: true, endsOn: true, cycleId: true, cycle: { select: { status: true, code: true } } } } as const;
const experimentSelect = {
  id: true, name: true, description: true, status: true, conclusion: true, createdAt: true,
  startWeek: weekSel, endWeek: weekSel,
  variants: { orderBy: { sort: "asc" }, select: { id: true, label: true, _count: { select: { templates: true } } } },
  members: { select: { memberId: true, variantId: true, member: { select: { displayName: true } } } },
} as const satisfies Prisma.ExperimentSelect;
type ExperimentRow = Prisma.ExperimentGetPayload<{ select: typeof experimentSelect }>;

/** The cycle's weeks from the start week to the end week (inclusive). */
async function weeksOf(e: Pick<ExperimentRow, "startWeek" | "endWeek">) {
  return prisma.week.findMany({
    where: { cycleId: e.startWeek.cycleId, number: { gte: e.startWeek.number, lte: e.endWeek.number } },
    orderBy: { number: "asc" }, select: { id: true, number: true, startsOn: true, endsOn: true },
  });
}

async function comparison(e: ExperimentRow) {
  const weeks = await weeksOf(e);
  const weekIds = weeks.map((w) => w.id);
  const variantIds = e.variants.map((v) => v.id);
  const allocations = await prisma.allocation.findMany({
    where: { weekId: { in: weekIds }, experimentVariantId: { in: variantIds } },
    select: { weekId: true, memberId: true, experimentVariantId: true },
  });
  // a touch counts for the variant on the hunter's allocation in the contact's lot week (what the queue uses)
  const variantOf = new Map(allocations.map((a) => [`${a.weekId}|${a.memberId}`, a.experimentVariantId!]));
  const memberIds = [...new Set(allocations.map((a) => a.memberId))];

  // touches to contacts whose company was prospected in the test weeks (by weekId, or by the day when it has none)
  const touches = !memberIds.length || !weeks.length ? [] : await prisma.touch.findMany({
    where: {
      skipped: false, sentOn: { not: null },
      approach: {
        memberId: { in: memberIds }, cycleId: e.startWeek.cycleId,
        companyProspection: { OR: [{ weekId: { in: weekIds } }, { weekId: null, prospectedOn: { gte: weeks[0].startsOn, lte: weeks.at(-1)!.endsOn } }] },
      },
    },
    select: { approachId: true, round: true, step: true, approach: { select: { id: true, memberId: true, ...lotSelect } } },
  });
  const lots = await lotWeeksOf([...new Map(touches.map((t) => [t.approachId, t.approach])).values()]);
  const approachIds = [...lots.keys()];
  const [replies, ats] = approachIds.length ? await Promise.all([
    prisma.contactResponse.findMany({ where: { approachId: { in: approachIds } }, select: { approachId: true, round: true, originStep: true, kind: true } }),
    prisma.at.findMany({ where: { approachId: { in: approachIds }, type: "DIAGNOSTICO" }, select: { approachId: true } }),
  ]) : [[], []];

  const counts = compareVariants({
    weekIds, variantOf: (w, m) => variantOf.get(`${w}|${m}`) ?? null,
    touches: touches.map((t) => ({ approachId: t.approachId, round: t.round, step: t.step, memberId: t.approach.memberId, lotWeekId: lots.get(t.approachId) ?? null })),
    replies: replies.map((r) => ({ approachId: r.approachId, round: r.round, originStep: r.originStep, positive: r.kind === "POSITIVE" })),
    ats,
  });
  const empty = { sent: 0, replies: 0, positive: 0, ats: 0, replyRate: { n: 0, d: 0, pct: null }, positiveRate: { n: 0, d: 0, pct: null }, atRate: { n: 0, d: 0, pct: null } };
  const variants = e.variants.map((v) => {
    const hunters = e.members.filter((m) => m.variantId === v.id).map((m) => ({ memberId: m.memberId, name: m.member.displayName })).sort((a, b) => a.name.localeCompare(b.name));
    const weeksAllocated = allocations.filter((a) => a.experimentVariantId === v.id).length;
    return { id: v.id, label: v.label, templates: v._count.templates, hunters, weeksAllocated, ...(counts.get(v.id) ?? empty) };
  });
  const totalAts = variants.reduce((n, v) => n + v.ats, 0);
  return { weeks: weeks.map((w) => ({ id: w.id, number: w.number, startsOn: ymdOf(w.startsOn), endsOn: ymdOf(w.endsOn) })), variants, smallSample: totalAts < SMALL_SAMPLE_ATS };
}

const view = async (e: ExperimentRow, today: string) => {
  const { startWeek: s, endWeek: f, variants: _v, members: _m, ...rest } = e;
  const startsOn = ymdOf(s.startsOn), endsOn = ymdOf(f.endsOn);
  return {
    ...rest, cycle: { id: s.cycleId, code: s.cycle.code },
    startWeek: { id: s.id, number: s.number, startsOn }, endWeek: { id: f.id, number: f.number, endsOn },
    /** by the dates (the stored status is the LO's) */
    phase: today < startsOn ? "before" : today > endsOn ? "after" : "during",
    ...(await comparison(e)),
  };
};

export async function listExperiments({ cycleId }: { cycleId?: string }, now = new Date()) {
  const ctx = await loadCadenceContext(now);
  const id = cycleId ?? (await getCurrentPeriod(null, ymdDate(ctx.today))).cycle?.id;
  if (!id) return { today: ctx.today, items: [] };
  const rows = await prisma.experiment.findMany({ where: { startWeek: { cycleId: id } }, orderBy: { startWeek: { number: "desc" } }, select: experimentSelect });
  return { today: ctx.today, items: await Promise.all(rows.map((e) => view(e, ctx.today))) };
}

export async function getExperiment(id: string, now = new Date()) {
  const e = await prisma.experiment.findUnique({ where: { id }, select: experimentSelect });
  if (!e) throw notFound("Teste A/B");
  return view(e, (await loadCadenceContext(now)).today);
}

/** Start and end weeks of one cycle that isn't closed, in order. */
async function validWeeks(startWeekId: string, endWeekId: string) {
  const [s, f] = await Promise.all([prisma.week.findUnique({ where: { id: startWeekId }, ...weekSel }), prisma.week.findUnique({ where: { id: endWeekId }, ...weekSel })]);
  if (!s || !f) throw notFound("Semana");
  if (s.cycleId !== f.cycleId) throw new ApiError(400, "As semanas do teste precisam ser do mesmo ciclo");
  if (f.number < s.number) throw new ApiError(400, "A semana final deve ser igual ou posterior à inicial");
  if (s.cycle.status === "CLOSED") throw conflict("Ciclo encerrado: o teste não pode mudar");
  return { s, f };
}

/**
 * Saves the hunters of each variant (experiment_member) and writes the variant on their allocations
 * in the test's weeks (clearing it from everyone else's). A hunter in another test over any of these
 * weeks → 409. Returns the hunter-weeks without an allocation yet: they get the variant when allocated.
 */
async function applyVariants(tx: Prisma.TransactionClient, e: { id: string; cycleId: string; from: number; to: number; variantIds: Record<"A" | "B", string> }, chosen: { A: string[]; B: string[] }) {
  const ids = [...chosen.A, ...chosen.B];
  if (ids.length) {
    const ok = await tx.cycleMember.findMany({ where: { cycleId: e.cycleId, memberId: { in: ids }, roles: { hasSome: PROSPECTOR_ROLES as never } }, select: { memberId: true } });
    if (ok.length !== new Set(ids).size) throw new ApiError(400, "Só hunters e ingressantes do ciclo entram em um teste A/B");
    const taken = await tx.experimentMember.findFirst({
      where: { memberId: { in: ids }, experimentId: { not: e.id }, experiment: { startWeek: { cycleId: e.cycleId, number: { lte: e.to } }, endWeek: { number: { gte: e.from } } } },
      select: { member: { select: { displayName: true } }, experiment: { select: { name: true } } },
    });
    if (taken) throw conflict(`${taken.member.displayName} já está no teste A/B "${taken.experiment.name}" em semanas que se cruzam com estas`);
  }
  await tx.experimentMember.deleteMany({ where: { experimentId: e.id } });
  const rows = (["A", "B"] as const).flatMap((label) => chosen[label].map((memberId) => ({ experimentId: e.id, variantId: e.variantIds[label], memberId })));
  if (rows.length) await tx.experimentMember.createMany({ data: rows });

  const weeks = await tx.week.findMany({ where: { cycleId: e.cycleId, number: { gte: e.from, lte: e.to } }, select: { id: true, number: true } });
  const weekIds = weeks.map((w) => w.id);
  await tx.allocation.updateMany({ where: { experimentVariantId: { in: Object.values(e.variantIds) } }, data: { experimentVariantId: null } });
  const missing: { weekNumber: number; memberId: string }[] = [];
  for (const label of ["A", "B"] as const) {
    if (!chosen[label].length) continue;
    await tx.allocation.updateMany({ where: { weekId: { in: weekIds }, memberId: { in: chosen[label] } }, data: { experimentVariantId: e.variantIds[label] } });
    const have = await tx.allocation.findMany({ where: { weekId: { in: weekIds }, memberId: { in: chosen[label] } }, select: { weekId: true, memberId: true } });
    for (const w of weeks) for (const m of chosen[label]) if (!have.some((x) => x.weekId === w.id && x.memberId === m)) missing.push({ weekNumber: w.number, memberId: m });
  }
  return missing;
}

export async function createExperiment(input: CreateExperimentInput) {
  const { s, f } = await validWeeks(input.startWeekId, input.endWeekId);
  const { id, missing } = await prisma.$transaction(async (tx) => {
    const e = await tx.experiment.create({
      data: { name: input.name, description: input.description ?? null, startWeekId: s.id, endWeekId: f.id, variants: { create: [{ label: "A", sort: 0 }, { label: "B", sort: 1 }] } },
      select: { id: true, variants: { select: { id: true, label: true } } },
    });
    const variantIds = Object.fromEntries(e.variants.map((v) => [v.label, v.id])) as Record<"A" | "B", string>;
    return { id: e.id, missing: await applyVariants(tx, { id: e.id, cycleId: s.cycleId, from: s.number, to: f.number, variantIds }, input.variants) };
  });
  return { ...(await getExperiment(id)), missing };
}

export async function updateExperiment(id: string, input: UpdateExperimentInput) {
  const cur = await prisma.experiment.findUnique({ where: { id }, select: experimentSelect });
  if (!cur) throw notFound("Teste A/B");
  const reshapes = input.startWeekId !== undefined || input.endWeekId !== undefined || input.variants !== undefined;
  if (reshapes && (input.status ?? cur.status) === "FINISHED") throw conflict("Teste encerrado: reabra para mudar as semanas ou os hunters");
  // name, status and conclusion stay editable after the cycle closes (the conclusion is written at the end)
  const weeks = reshapes ? await validWeeks(input.startWeekId ?? cur.startWeek.id, input.endWeekId ?? cur.endWeek.id) : null;
  const variantIds = Object.fromEntries(cur.variants.map((v) => [v.label, v.id])) as Record<"A" | "B", string>;
  const missing = await prisma.$transaction(async (tx) => {
    await tx.experiment.update({
      where: { id },
      data: {
        ...(input.name !== undefined && { name: input.name }), ...(input.description !== undefined && { description: input.description }),
        ...(input.status !== undefined && { status: input.status }), ...(input.conclusion !== undefined && { conclusion: input.conclusion }),
        ...(weeks && { startWeekId: weeks.s.id, endWeekId: weeks.f.id }),
      },
    });
    if (!weeks) return [];
    const { s, f } = weeks;
    // keep the hunters when only the weeks change
    const chosen = input.variants ?? await currentHunters(tx, id, variantIds);
    return applyVariants(tx, { id, cycleId: s.cycleId, from: s.number, to: f.number, variantIds }, chosen);
  });
  return { ...(await getExperiment(id)), missing };
}

async function currentHunters(tx: Prisma.TransactionClient, experimentId: string, variantIds: Record<"A" | "B", string>) {
  const rows = await tx.experimentMember.findMany({ where: { experimentId }, select: { memberId: true, variantId: true } });
  const of = (label: "A" | "B") => rows.filter((r) => r.variantId === variantIds[label]).map((r) => r.memberId);
  return { A: of("A"), B: of("B") };
}

/** Only a test whose variants have no message templates (the touches keep the template they used). */
export async function deleteExperiment(id: string) {
  const e = await prisma.experiment.findUnique({ where: { id }, select: { id: true, variants: { select: { _count: { select: { templates: true } } } } } });
  if (!e) throw notFound("Teste A/B");
  if (e.variants.some((v) => v._count.templates > 0)) throw conflict("O teste tem mensagens próprias: desative-as em Cadência e mensagens ou encerre o teste em vez de excluir");
  await prisma.$transaction([
    prisma.allocation.updateMany({ where: { experimentVariant: { experimentId: id } }, data: { experimentVariantId: null } }),
    prisma.experiment.delete({ where: { id } }),
  ]);
  return { deleted: id };
}

/** The variant an allocation of this hunter in this week gets: their variant in a test covering the week. null = not in a test. */
export async function inheritedVariant(weekId: string, memberId: string, db: Prisma.TransactionClient = prisma) {
  const week = await db.week.findUnique({ where: { id: weekId }, select: { cycleId: true, number: true } });
  if (!week) return null;
  const m = await db.experimentMember.findFirst({
    where: { memberId, experiment: { startWeek: { cycleId: week.cycleId, number: { lte: week.number } }, endWeek: { number: { gte: week.number } } } },
    select: { variantId: true },
  });
  return m?.variantId ?? null;
}
