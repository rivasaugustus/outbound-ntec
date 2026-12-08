import prisma from "@/backend/services/db";
import type { MarkSentInput } from "@/backend/schemas";
import { ApiError, isUniqueViolation, notFound } from "@/utils/api/server/apiError";
import { resolveTemplate } from "@/lib/outbound/templates";
import { ymdDate } from "@/lib/outbound/dates";
import { ddmm } from "@/lib/date-only";
import { isWhatsappTrack } from "@/lib/outbound/cadence";
import { loadCadenceContext, nextTouchesOf, pendingResumption, planOf, planSelect, ymdOf, type CadenceContext, type PlanApproach } from "./context";
import { ownerOnly, type Actor } from "./actor";
import { lotWeeksOf } from "@/backend/services/weeks/lot";

// Marking touches (A3). A touch is written only when it is done: plannedOn = its chained planned
// date at that moment, isLate = sent after it (B10; never for WhatsApp, B10b). Each touch stamps the template it used (B9),
// extends the company lock (B5), and the last applicable touch closes the approach (CADENCE_FINISHED).

/**
 * Picks the template a contact gets for a step: the A/B variant of the hunter's allocation in the
 * contact's lot week (the week its company was prospected; lib/outbound/lot.ts), then sector/persona
 * (B8, B15). The variant stays the same for the whole cadence. Loaded once per request for the given
 * approaches, so bulk marking doesn't query per contact.
 */
export async function templatePicker(memberId: string, approaches: readonly PlanApproach[]) {
  const lots = await lotWeeksOf(approaches);
  const lotIds = [...new Set([...lots.values()].filter((id): id is string => !!id))];
  const [allocations, templates] = await Promise.all([
    lotIds.length ? prisma.allocation.findMany({ where: { weekId: { in: lotIds }, memberId }, select: { weekId: true, experimentVariantId: true } }) : [],
    prisma.messageTemplate.findMany({ where: { active: true }, select: { id: true, code: true, version: true, body: true, step: true, sectorId: true, personaId: true, experimentVariantId: true } }),
  ]);
  const variantOf = new Map(allocations.map((x) => [x.weekId, x.experimentVariantId]));
  return (a: PlanApproach, step: number) => {
    const lot = lots.get(a.id) ?? null;
    return resolveTemplate(templates.filter((t) => t.step === step), {
      sectorId: a.contact.company?.sectorId ?? null, subsectorId: a.contact.company?.subsectorId ?? null,
      personaId: a.contact.personaId ?? a.contact.personaSuggestedId, experimentVariantId: lot ? variantOf.get(lot) ?? null : null,
    });
  };
}
type TemplatePick = Awaited<ReturnType<typeof templatePicker>>;

/**
 * The touch row for one of the approach's due steps (one per track, B10b), sent today, and whether it
 * finishes the round. Throws 409 when the approach isn't in cadence or `step` isn't due.
 */
function buildTouch(a: PlanApproach, step: number, ctx: CadenceContext, pick: TemplatePick, now: Date) {
  if (a.status !== "IN_CADENCE") throw new ApiError(409, "Este contato não está em cadência");
  const paused = pendingResumption(a);
  if (paused) throw new ApiError(409, `Este contato tem retomada marcada para ${ddmm(ymdOf(paused.resumeOn))}`);
  const nexts = planOf(a, ctx)?.nexts ?? [];
  if (!nexts.length) throw new ApiError(409, "Este contato não tem toque pendente");
  const next = nexts.find((n) => n.step === step);
  if (!next) throw new ApiError(409, `O próximo toque deste contato é ${nexts.map((n) => n.label).join(" ou ")}`);
  const after = planOf({ ...a, touches: [...a.touches, { id: "", step, round: a.currentRound, sentOn: ymdDate(ctx.today), skipped: false, createdAt: now }] }, ctx);
  const data = {
    approachId: a.id, round: a.currentRound, step, channel: next.channel, plannedOn: ymdDate(next.plannedOn),
    sentAt: now, sentOn: ymdDate(ctx.today), isLate: next.channel !== "WHATSAPP" && ctx.today > next.plannedOn, templateId: pick(a, step)?.id ?? null,
  };
  return { data, finished: !!after?.finished, nextAfter: after?.next ?? null };
}

const CLOSE = (now: Date) => ({ status: "DONE" as const, closedAt: now, closeReason: "CADENCE_FINISHED" as const });

/** "Marcar como enviado". */
export async function markSent({ approachId, step }: MarkSentInput, actor: Actor, now = new Date()) {
  const a = await prisma.approach.findUnique({ where: { id: approachId }, select: planSelect });
  ownerOnly(a, actor);
  const ctx = await loadCadenceContext(now);
  const { data, finished, nextAfter } = buildTouch(a!, step, ctx, await templatePicker(a!.memberId, [a!]), now);
  try {
    const touch = await prisma.$transaction(async (tx) => {
      const t = await tx.touch.create({ data, select: { id: true, step: true, round: true, plannedOn: true, sentOn: true, isLate: true, templateId: true } });
      if (a!.companyProspectionId) await tx.companyProspection.update({ where: { id: a!.companyProspectionId }, data: { lastActivityAt: now } });
      if (finished) await tx.approach.update({ where: { id: a!.id }, data: CLOSE(now) });
      return t;
    });
    return { touch, finished, next: nextAfter };
  } catch (e) {
    // double click: the (approach, round, step) unique key
    if (isUniqueViolation(e)) throw new ApiError(409, "Este toque já foi registrado");
    throw e;
  }
}

/**
 * Bulk "Marcar LinkedIn 1 como enviado hoje": only approaches still waiting for the first step; the
 * rest are skipped. One transaction with batched writes (up to 1000 contacts, the prototype's
 * "lote grande"); a touch already there (double click) is left as is.
 */
export async function markFirstTouchSent(approachIds: string[], actor: Actor, now = new Date()) {
  const rows = await prisma.approach.findMany({ where: { id: { in: approachIds } }, select: planSelect });
  if (rows.length !== approachIds.length) throw notFound("Contato");
  rows.forEach((r) => ownerOnly(r, actor));
  const ctx = await loadCadenceContext(now);
  const first = ctx.steps.filter((s) => s.active).sort((x, y) => x.step - y.step)[0];
  if (!first) return { marked: [], skipped: rows.length, step: null };
  const pick = await templatePicker(actor.memberId!, rows);
  const todo = rows.filter((a) => a.status === "IN_CADENCE" && nextTouchesOf(a, ctx).some((n) => n.step === first.step)).map((a) => ({ a, ...buildTouch(a, first.step, ctx, pick, now) }));
  const prospections = [...new Set(todo.map((x) => x.a.companyProspectionId).filter((id): id is string => !!id))];
  const finished = todo.filter((x) => x.finished).map((x) => x.a.id);
  if (todo.length) {
    await prisma.$transaction(async (tx) => {
      await tx.touch.createMany({ data: todo.map((x) => x.data), skipDuplicates: true });
      if (prospections.length) await tx.companyProspection.updateMany({ where: { id: { in: prospections } }, data: { lastActivityAt: now } });
      if (finished.length) await tx.approach.updateMany({ where: { id: { in: finished } }, data: CLOSE(now) });
    });
  }
  return { marked: todo.map((x) => x.a.id), skipped: rows.length - todo.length, step: first.label };
}

/**
 * "Desfazer": only today's touch, the latest of its track in the current round (B10b). A main step that
 * anchors a WhatsApp touch already recorded (LinkedIn 1 → WhatsApp 1) can't be undone. Reopens an approach the touch
 * had closed (CADENCE_FINISHED); a reply or AT recorded since then blocks the undo.
 */
export async function undoTouch(touchId: string, actor: Actor, now = new Date()) {
  const t = await prisma.touch.findUnique({ where: { id: touchId }, select: { id: true, step: true, round: true, sentOn: true, skipped: true, approach: { select: planSelect } } });
  if (!t) throw notFound("Toque");
  ownerOnly(t.approach, actor);
  const a = t.approach;
  const ctx = await loadCadenceContext(now);
  if (!t.sentOn || ymdOf(t.sentOn) !== ctx.today) throw new ApiError(409, "Só dá para desfazer um envio no mesmo dia");
  const wa = new Set(ctx.steps.filter(isWhatsappTrack).map((s) => s.step));
  const round = a.touches.filter((x) => x.round === a.currentRound);
  const latest = Math.max(...round.filter((x) => wa.has(x.step) === wa.has(t.step)).map((x) => x.step));
  if (t.round !== a.currentRound || t.step !== latest) throw new ApiError(409, "Só dá para desfazer o último toque do contato");
  const firstWa = Math.min(...wa);
  const anchor = Math.max(-1, ...ctx.steps.filter((s) => s.active && !wa.has(s.step) && s.step < firstWa).map((s) => s.step));
  if (t.step === anchor && round.some((x) => wa.has(x.step))) throw new ApiError(409, "Desfaça antes o toque de WhatsApp deste contato");
  const reopens = a.status === "DONE" && a.closeReason === "CADENCE_FINISHED";
  if (a.status !== "IN_CADENCE" && !reopens) throw new ApiError(409, "Este contato já tem uma resposta ou AT registrada");
  await prisma.$transaction(async (tx) => {
    await tx.touch.delete({ where: { id: t.id } });
    if (reopens) await tx.approach.update({ where: { id: a.id }, data: { status: "IN_CADENCE", closedAt: null, closeReason: null } });
  });
  return { undone: t.id, reopened: reopens };
}
