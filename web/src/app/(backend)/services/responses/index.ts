import prisma from "@/backend/services/db";
import type { CreateResponseInput } from "@/backend/schemas";
import { ApiError, isUniqueViolation, notFound } from "@/utils/api/server/apiError";
import { ymdDate } from "@/lib/outbound/dates";
import { todayYmd } from "@/lib/date-only";
import { loadCadenceContext, ownerOnly, pendingResumption, planOf, planSelect, ymdOf, type Actor, type PlanApproach } from "@/backend/services/queue";

// "Registrar resposta" (B12, A3c). One per round. Positive → CONVERSATION (follow-ups until the AT);
// negative → DONE (NEGATIVE_REPLY). A reply can arrive after the cadence finished (CADENCE_FINISHED)
// or before the first touch (originStep 0). It extends the company lock (B5) and resolves a pending
// retomada (the contact answered): its resumedAt = the reply's registeredAt, so undoing the reply
// can find it and make it pending again.

/** Approaches that can still get a reply: waiting, in cadence, or closed only because the cadence ended. */
export const canReply = (a: Pick<PlanApproach, "status" | "closeReason">) =>
  a.status === "WAITING" || a.status === "IN_CADENCE" || (a.status === "DONE" && a.closeReason === "CADENCE_FINISHED");

export async function createResponse({ approachId, kind, respondedOn, originStep }: CreateResponseInput, actor: Actor, now = new Date()) {
  const a = await prisma.approach.findUnique({ where: { id: approachId }, select: planSelect });
  ownerOnly(a, actor);
  if (!canReply(a)) throw new ApiError(409, "Este contato já tem resposta, AT ou foi encerrado");
  const ctx = await loadCadenceContext(now);
  if (respondedOn > ctx.today) throw new ApiError(400, "A data da resposta não pode ser depois de hoje");
  if (originStep > 0) {
    const t = a.touches.find((x) => x.round === a.currentRound && x.step === originStep && x.sentOn);
    if (!t) throw new ApiError(400, "Esse toque não foi enviado nesta rodada");
    if (respondedOn < ymdOf(t.sentOn!)) throw new ApiError(400, "A resposta não pode ser antes do toque em que veio");
  }
  const pending = pendingResumption(a);
  const status = kind === "POSITIVE"
    ? { status: "CONVERSATION" as const, closedAt: null, closeReason: null }
    : { status: "DONE" as const, closedAt: now, closeReason: "NEGATIVE_REPLY" as const };
  try {
    const response = await prisma.$transaction(async (tx) => {
      const r = await tx.contactResponse.create({
        data: { approachId, round: a.currentRound, kind, respondedOn: ymdDate(respondedOn), originStep, registeredAt: now },
        select: { id: true, round: true, kind: true, respondedOn: true, originStep: true },
      });
      await tx.approach.update({ where: { id: approachId }, data: status });
      if (a.companyProspectionId) await tx.companyProspection.update({ where: { id: a.companyProspectionId }, data: { lastActivityAt: now } });
      if (pending) await tx.resumption.updateMany({ where: { id: pending.id, resumedAt: null }, data: { resumedAt: now } });
      return r;
    });
    return { response, status: status.status, resolvedResumption: pending?.id ?? null };
  } catch (e) {
    if (isUniqueViolation(e)) throw new ApiError(409, "Este contato já tem resposta nesta rodada");
    throw e;
  }
}

/**
 * "Desfazer" a reply: same day, current round, and nothing happened since (status still the one the
 * reply set, no follow-up). The status goes back to what the cadence says, and a retomada the reply
 * resolved is pending again (a paused contact stays paused, B4c).
 */
export async function undoResponse(id: string, actor: Actor, now = new Date()) {
  const r = await prisma.contactResponse.findUnique({
    where: { id },
    select: { id: true, round: true, kind: true, registeredAt: true, approach: { select: { ...planSelect, _count: { select: { followUps: true } } } } },
  });
  if (!r) throw notFound("Resposta");
  ownerOnly(r.approach, actor);
  const a = r.approach;
  const ctx = await loadCadenceContext(now);
  if (todayYmd(ctx.timezone, r.registeredAt) !== ctx.today) throw new ApiError(409, "Só dá para desfazer uma resposta no mesmo dia");
  if (a.status === "AT_BOOKED") throw new ApiError(409, "Este contato já tem AT marcada: a resposta não pode ser desfeita");
  const untouched = r.round === a.currentRound && (r.kind === "POSITIVE" ? a.status === "CONVERSATION" : a.status === "DONE" && a.closeReason === "NEGATIVE_REPLY");
  if (!untouched) throw new ApiError(409, "Este contato já mudou depois da resposta");
  if (a._count.followUps > 0) throw new ApiError(409, "Apague os follow-ups antes de desfazer a resposta");
  const plan = planOf(a, ctx);
  const back = !plan ? { status: "WAITING" as const, closedAt: null, closeReason: null }
    : plan.finished ? { status: "DONE" as const, closedAt: now, closeReason: "CADENCE_FINISHED" as const }
    : { status: "IN_CADENCE" as const, closedAt: null, closeReason: null };
  await prisma.$transaction(async (tx) => {
    await tx.contactResponse.delete({ where: { id: r.id } });
    await tx.approach.update({ where: { id: a.id }, data: back });
    // at most one pending (resumption_one_pending): only if none was scheduled since
    if (!(await tx.resumption.findFirst({ where: { approachId: a.id, resumedAt: null }, select: { id: true } }))) {
      await tx.resumption.updateMany({ where: { approachId: a.id, resumedAt: r.registeredAt, startedRound: null }, data: { resumedAt: null } });
    }
  });
  return { undone: r.id, status: back.status };
}
