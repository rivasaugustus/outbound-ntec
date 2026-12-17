import prisma from "@/backend/services/db";
import type { CreateResumptionInput, ResumptionAction } from "@/backend/schemas";
import { ApiError, isUniqueViolation, notFound } from "@/utils/api/server/apiError";
import { ymdDate } from "@/lib/outbound/dates";
import { todayYmd } from "@/lib/date-only";
import { loadCadenceContext, ownerOnly, pendingResumption, planSelect, ymdOf, type Actor, type PlanApproach } from "@/backend/services/queue";

// Retomadas (B13, A3c). "Retomar depois" takes the contact out of the cadence queue until the date
// (status unchanged; one pending retomada per approach, unique index). On the day it shows in
// Retomadas, where the hunter restarts the cadence (next round on the same approach, step 1 from
// that day), moves the date or closes the approach (CLOSED_BY_HUNTER, decision 2026-12-05).
// Contacts out of the cadence (closed or discarded) can be scheduled too, from the contact drawer.

/** In cadence or out of it (closed for any reason, or discarded): the hunter may come back to anyone.
 * Not while waiting (its cadence hasn't started), in conversation or with an AT (their own flows). */
const RESUMABLE_STATUSES = ["IN_CADENCE", "DONE", "DISCARDED"] as const;
export const canResume = (a: Pick<PlanApproach, "status">) => (RESUMABLE_STATUSES as readonly string[]).includes(a.status);
const RESUMABLE = { status: { in: [...RESUMABLE_STATUSES] } };

function notBefore(today: string, resumeOn: string) {
  if (resumeOn < today) throw new ApiError(400, "O dia para retomar não pode ser antes de hoje");
}

/** "Retomar depois": schedules it, or moves the date/reason of the pending one (old app). */
export async function createResumption({ approachId, resumeOn, reason }: CreateResumptionInput, actor: Actor, now = new Date()) {
  const a = await prisma.approach.findUnique({ where: { id: approachId }, select: planSelect });
  ownerOnly(a, actor);
  if (!canResume(a)) throw new ApiError(409, "Não dá para retomar um contato aguardando início, em conversa ou com AT");
  const { today } = await loadCadenceContext(now);
  notBefore(today, resumeOn);
  const select = { id: true, resumeOn: true, reason: true } as const;
  const pending = pendingResumption(a);
  try {
    const resumption = pending
      ? await prisma.resumption.update({ where: { id: pending.id }, data: { resumeOn: ymdDate(resumeOn), reason: reason ?? null }, select })
      : await prisma.resumption.create({ data: { approachId, resumeOn: ymdDate(resumeOn), reason: reason ?? null }, select });
    return { resumption, updated: !!pending };
  } catch (e) {
    if (isUniqueViolation(e)) throw new ApiError(409, "Este contato já tem uma retomada marcada");
    throw e;
  }
}

/** Retomadas due by today (the hunter's), the most overdue first, then by name; with the org's today. */
export async function listDueResumptions(memberId: string | null, now = new Date()) {
  if (!memberId) throw new ApiError(400, "Seu usuário não tem cadastro de pessoa: peça ao GC");
  const ctx = await loadCadenceContext(now);
  const rows = await prisma.resumption.findMany({
    where: { resumedAt: null, resumeOn: { lte: ymdDate(ctx.today) }, approach: { memberId, ...RESUMABLE } },
    select: {
      id: true, resumeOn: true, reason: true, createdAt: true,
      approach: {
        select: {
          id: true, currentRound: true, status: true,
          touches: { where: { sentOn: { not: null } }, orderBy: [{ round: "desc" }, { step: "desc" }], take: 1, select: { step: true, round: true, sentOn: true } },
          contact: {
            select: {
              id: true, name: true, jobTitle: true, headline: true, phone: true,
              company: { select: { id: true, name: true, sector: { select: { name: true } }, subsector: { select: { name: true } } } },
              persona: { select: { id: true, label: true } }, personaSuggested: { select: { id: true, label: true } },
            },
          },
        },
      },
    },
  });
  const label = new Map(ctx.steps.map((s) => [s.step, s.label]));
  const DAY = 86_400_000;
  const items = rows
    .map(({ approach: { contact: c, touches: [last], ...a }, ...r }) => {
      const resumeOn = ymdOf(r.resumeOn);
      return {
        id: r.id, resumeOn, reason: r.reason, scheduledAt: r.createdAt,
        lateDays: Math.round((ymdDate(ctx.today).getTime() - ymdDate(resumeOn).getTime()) / DAY),
        approachId: a.id, round: a.currentRound, finished: a.status !== "IN_CADENCE",
        lastTouch: last ? { step: last.step, round: last.round, label: label.get(last.step) ?? `Toque ${last.step}`, sentOn: ymdOf(last.sentOn!) } : null,
        contact: {
          id: c.id, name: c.name, jobTitle: c.jobTitle, headline: c.headline, phone: c.phone,
          company: c.company && { id: c.company.id, name: c.company.name, sector: c.company.sector.name, subsector: c.company.subsector?.name ?? null },
          persona: c.persona ?? c.personaSuggested, personaConfirmed: !!c.persona,
        },
      };
    })
    .sort((x, y) => y.lateDays - x.lateDays || x.contact.name.localeCompare(y.contact.name, "pt-BR"));
  return { today: ctx.today, items };
}

/** Moves the date, restarts the cadence (round n+1 from today), closes the approach or undoes the close. */
export async function actOnResumption(id: string, input: ResumptionAction, actor: Actor, now = new Date()) {
  const r = await prisma.resumption.findUnique({ where: { id }, select: { id: true, resumedAt: true, startedRound: true, approach: { select: { ...planSelect, closedAt: true } } } });
  if (!r) throw notFound("Retomada");
  ownerOnly(r.approach, actor);
  const a = r.approach;
  const ctx = await loadCadenceContext(now);
  if (input.action === "reopen") return reopen(r, a, ctx.timezone, ctx.today);
  if (r.resumedAt) throw new ApiError(409, "Esta retomada já foi resolvida");
  if (!canResume(a)) throw new ApiError(409, "Este contato não está mais em cadência");

  if (input.action === "reschedule") {
    notBefore(ctx.today, input.resumeOn);
    const updated = await prisma.resumption.update({ where: { id }, data: { resumeOn: ymdDate(input.resumeOn) }, select: { id: true, resumeOn: true } });
    return { action: input.action, resumption: updated };
  }

  const round = a.currentRound + 1;
  await prisma.$transaction(async (tx) => {
    // double click: only the first call finds it still pending
    const { count } = await tx.resumption.updateMany({
      where: { id, resumedAt: null },
      data: input.action === "restart" ? { resumedAt: now, startedRound: round } : { resumedAt: now },
    });
    if (count !== 1) throw new ApiError(409, "Esta retomada já foi resolvida");
    if (input.action === "restart") {
      // roundStartOf reads this resumption (startedRound + resumedAt): step 1 is due today
      await tx.approach.update({ where: { id: a.id }, data: { status: "IN_CADENCE", currentRound: round, closedAt: null, closeReason: null } });
    } else if (a.status === "IN_CADENCE") {
      await tx.approach.update({ where: { id: a.id }, data: { status: "DONE", closedAt: now, closeReason: "CLOSED_BY_HUNTER" } });
    }
  });
  return input.action === "restart" ? { action: input.action, round } : { action: input.action, closed: true };
}

/**
 * "Desfazer" an "Encerrar" from Retomadas, same day: the retomada is pending again and an approach
 * closed mid-cadence (CLOSED_BY_HUNTER) goes back in cadence. A restart or a reply can't be undone here.
 */
async function reopen(r: { id: string; resumedAt: Date | null; startedRound: number | null }, a: PlanApproach & { closedAt: Date | null }, timezone: string, today: string) {
  // "Encerrar" writes closedAt = resumedAt; an approach already closed before it was left as is.
  // Anything else (a reply or AT resolved it) is not an "Encerrar" and can't be undone here.
  const closedHere = a.status === "DONE" && a.closeReason === "CLOSED_BY_HUNTER" && a.closedAt?.getTime() === r.resumedAt?.getTime();
  const closedBefore = (a.status === "DONE" || a.status === "DISCARDED") && !!a.closedAt && !!r.resumedAt && a.closedAt < r.resumedAt;
  if (!r.resumedAt || r.startedRound !== null || !(closedHere || closedBefore)) throw new ApiError(409, "Não dá para desfazer esta retomada");
  if (todayYmd(timezone, r.resumedAt) !== today) throw new ApiError(409, "Só dá para desfazer no mesmo dia");
  try {
    await prisma.$transaction(async (tx) => {
      const { count } = await tx.resumption.updateMany({ where: { id: r.id, resumedAt: { not: null } }, data: { resumedAt: null } });
      if (count !== 1) throw new ApiError(409, "Não dá para desfazer esta retomada");
      if (closedHere) await tx.approach.update({ where: { id: a.id }, data: { status: "IN_CADENCE", closedAt: null, closeReason: null } });
    });
  } catch (e) {
    // another retomada was scheduled meanwhile (one pending per approach)
    if (isUniqueViolation(e)) throw new ApiError(409, "Este contato já tem outra retomada marcada");
    throw e;
  }
  return { action: "reopen" as const, reopened: closedHere };
}
