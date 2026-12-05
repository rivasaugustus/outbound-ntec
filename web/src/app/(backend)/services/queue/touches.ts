import prisma from "@/backend/services/db";
import type { MarkSentInput } from "@/backend/schemas";
import { ApiError, notFound } from "@/utils/api/server/apiError";
import { resolveTemplate } from "@/lib/outbound/templates";
import { ymdDate } from "@/lib/outbound/dates";
import { loadCadenceContext, planOf, planSelect, ymdOf, type CadenceContext, type PlanApproach } from "./context";

// Marking touches (A3). A touch is written only when it is done: plannedOn = its chained planned
// date at that moment, isLate = sent after it (B10). Each touch stamps the template it used (B9),
// extends the company lock (B5), and the last applicable touch closes the approach (CADENCE_FINISHED).

type Actor = { memberId: string | null };

function ownerOnly(a: { memberId: string } | null, actor: Actor) {
  if (!a) throw notFound("Contato");
  if (!actor.memberId) throw new ApiError(400, "Seu usuário não tem cadastro de pessoa: peça ao GC");
  if (a.memberId !== actor.memberId) throw new ApiError(403, "Este contato é de outro hunter");
}

/**
 * Picks the template a contact gets for a step today: the hunter's A/B variant for the week, then
 * sector/persona (B8, B15). Loaded once per request, so bulk marking doesn't query per contact.
 */
export async function templatePicker(memberId: string, today: string) {
  const week = await prisma.week.findFirst({ where: { startsOn: { lte: ymdDate(today) }, endsOn: { gte: ymdDate(today) } }, select: { id: true } });
  const [allocation, templates] = await Promise.all([
    week ? prisma.allocation.findFirst({ where: { weekId: week.id, memberId }, select: { experimentVariantId: true } }) : null,
    prisma.messageTemplate.findMany({ where: { active: true }, select: { id: true, step: true, sectorId: true, personaId: true, experimentVariantId: true } }),
  ]);
  const variant = allocation?.experimentVariantId ?? null;
  return (a: PlanApproach, step: number) => resolveTemplate(templates.filter((t) => t.step === step), {
    sectorId: a.contact.company?.sectorId ?? null, subsectorId: a.contact.company?.subsectorId ?? null,
    personaId: a.contact.personaId ?? a.contact.personaSuggestedId, experimentVariantId: variant,
  });
}
type TemplatePick = Awaited<ReturnType<typeof templatePicker>>;

/** Writes the approach's next touch, sent today. Throws 409 when it isn't the next step. */
async function send(a: PlanApproach, step: number, ctx: CadenceContext, pick: TemplatePick, now: Date) {
  if (a.status !== "IN_CADENCE") throw new ApiError(409, "Este contato não está em cadência");
  const plan = planOf(a, ctx);
  if (!plan?.next) throw new ApiError(409, "Este contato não tem toque pendente");
  if (plan.next.step !== step) throw new ApiError(409, `O próximo toque deste contato é ${plan.next.label}`);
  const next = plan.next;
  const template = pick(a, step);
  const after = planOf({ ...a, touches: [...a.touches, { id: "", step, round: a.currentRound, sentOn: ymdDate(ctx.today), skipped: false, createdAt: now }] }, ctx);
  const finished = !!after?.finished;
  try {
    const touch = await prisma.$transaction(async (tx) => {
      const t = await tx.touch.create({
        data: {
          approachId: a.id, round: a.currentRound, step, channel: next.channel, plannedOn: ymdDate(next.plannedOn),
          sentAt: now, sentOn: ymdDate(ctx.today), isLate: ctx.today > next.plannedOn, templateId: template?.id ?? null,
        },
        select: { id: true, step: true, round: true, plannedOn: true, sentOn: true, isLate: true, templateId: true },
      });
      if (a.companyProspectionId) await tx.companyProspection.update({ where: { id: a.companyProspectionId }, data: { lastActivityAt: now } });
      if (finished) await tx.approach.update({ where: { id: a.id }, data: { status: "DONE", closedAt: now, closeReason: "CADENCE_FINISHED" } });
      return t;
    });
    return { touch, finished, next: after?.next ?? null };
  } catch (e) {
    // double click: the (approach, round, step) unique key
    if ((e as { code?: string }).code === "P2002") throw new ApiError(409, "Este toque já foi registrado");
    throw e;
  }
}

/** "Marcar como enviado". */
export async function markSent({ approachId, step }: MarkSentInput, actor: Actor, now = new Date()) {
  const a = await prisma.approach.findUnique({ where: { id: approachId }, select: planSelect });
  ownerOnly(a, actor);
  const ctx = await loadCadenceContext(now);
  return send(a!, step, ctx, await templatePicker(a!.memberId, ctx.today), now);
}

/** Bulk "Marcar LinkedIn 1 como enviado hoje": only approaches still waiting for the first step; the rest are skipped. */
export async function markFirstTouchSent(approachIds: string[], actor: Actor, now = new Date()) {
  const rows = await prisma.approach.findMany({ where: { id: { in: approachIds } }, select: planSelect });
  if (rows.length !== approachIds.length) throw notFound("Contato");
  rows.forEach((r) => ownerOnly(r, actor));
  const ctx = await loadCadenceContext(now);
  const first = ctx.steps.filter((s) => s.active).sort((x, y) => x.step - y.step)[0];
  const pick = await templatePicker(actor.memberId!, ctx.today);
  const marked: string[] = [];
  for (const a of rows) {
    const plan = a.status === "IN_CADENCE" ? planOf(a, ctx) : null;
    if (!first || plan?.next?.step !== first.step) continue;
    await send(a, first.step, ctx, pick, now);
    marked.push(a.id);
  }
  return { marked, skipped: rows.length - marked.length, step: first?.label ?? null };
}

/**
 * "Desfazer": only today's touch, the latest of the current round. Reopens an approach the touch
 * had closed (CADENCE_FINISHED); a reply or AT recorded since then blocks the undo.
 */
export async function undoTouch(touchId: string, actor: Actor, now = new Date()) {
  const t = await prisma.touch.findUnique({ where: { id: touchId }, select: { id: true, step: true, round: true, sentOn: true, skipped: true, approach: { select: planSelect } } });
  if (!t) throw notFound("Toque");
  ownerOnly(t.approach, actor);
  const a = t.approach;
  const ctx = await loadCadenceContext(now);
  if (!t.sentOn || ymdOf(t.sentOn) !== ctx.today) throw new ApiError(409, "Só dá para desfazer um envio no mesmo dia");
  const latest = Math.max(...a.touches.filter((x) => x.round === a.currentRound).map((x) => x.step));
  if (t.round !== a.currentRound || t.step !== latest) throw new ApiError(409, "Só dá para desfazer o último toque do contato");
  const reopens = a.status === "DONE" && a.closeReason === "CADENCE_FINISHED";
  if (a.status !== "IN_CADENCE" && !reopens) throw new ApiError(409, "Este contato já tem uma resposta ou AT registrada");
  await prisma.$transaction(async (tx) => {
    await tx.touch.delete({ where: { id: t.id } });
    if (reopens) await tx.approach.update({ where: { id: a.id }, data: { status: "IN_CADENCE", closedAt: null, closeReason: null } });
  });
  return { undone: t.id, reopened: reopens };
}
