import prisma from "@/backend/services/db";
import type { Prisma } from "@/generated/prisma/client";
import type { AtStatus } from "@/generated/prisma/enums";
import { ApiError, notFound } from "@/utils/api/server/apiError";
import { suggestionsFor } from "@/lib/outbound/ats";
import { personNameKey } from "@/lib/outbound/linkedin";
import { loadCadenceContext } from "@/backend/services/queue";
import { linkAt } from "./shared";

export { handleSkill, type SkillAnswer } from "./skill";

// ATs (A4a): list and detail (hunters see their own, leadership everything), and the LO's
// reconciliation queue (B16): ATs from the skill that no approach matched.

export type AtActor = { memberId: string | null; leader: boolean };
export type ListAtsQuery = { cycleId?: string; memberId?: string; status?: AtStatus; queue?: boolean };

const atSelect = {
  id: true, type: true, status: true, bookedAt: true, scheduledOriginal: true, scheduledCurrent: true, statusAt: true, origin: true, cycleId: true,
  prospectNameRaw: true, companyNameRaw: true, hunterRaw: true, cnRaw: true, channelRaw: true, approachId: true, reconciledAt: true,
  pipedriveDealId: true, pipedriveStageId: true,
  hunter: { select: { id: true, displayName: true } }, cn: { select: { id: true, displayName: true } },
  contact: { select: { id: true, name: true, company: { select: { id: true, name: true } } } },
  _count: { select: { events: { where: { type: "RESCHEDULED" } } } },
} as const satisfies Prisma.AtSelect;

type AtRow = Prisma.AtGetPayload<{ select: typeof atSelect }>;
const toItem = ({ _count, ...a }: AtRow) => ({ ...a, reschedules: _count.events, inQueue: !a.approachId });

function scope(q: Pick<ListAtsQuery, "memberId">, actor: AtActor): Prisma.AtWhereInput {
  if (!actor.leader) {
    if (!actor.memberId) throw new ApiError(400, "Seu usuário não tem cadastro de pessoa: peça ao GC");
    if (q.memberId && q.memberId !== actor.memberId) throw new ApiError(403, "Só a liderança vê as ATs de outro hunter");
    return { hunterId: actor.memberId };
  }
  return q.memberId ? { hunterId: q.memberId } : {};
}

/** ATs newest booked first. `queue` = only the reconciliation queue. */
export async function listAts(q: ListAtsQuery, actor: AtActor) {
  const where: Prisma.AtWhereInput = {
    ...scope(q, actor), ...(q.cycleId && { cycleId: q.cycleId }), ...(q.status && { status: q.status }), ...(q.queue && { approachId: null }),
  };
  const rows = await prisma.at.findMany({ where, orderBy: { bookedAt: "desc" }, select: atSelect, take: 1000 });
  return rows.map(toItem);
}

/** One AT with its log (oldest first). */
export async function getAt(id: string, actor: AtActor) {
  const a = await prisma.at.findUnique({
    where: { id },
    select: {
      ...atSelect, jobTitleRaw: true, linkedinRaw: true, prospectingReason: true, fichaMessage: true, fichaRaw: true,
      events: { orderBy: [{ occurredAt: "asc" }, { createdAt: "asc" }], select: { id: true, type: true, occurredAt: true, previousScheduledFor: true, newScheduledFor: true, reason: true, author: true, origin: true, pipedriveStageId: true } },
      pipedriveActivities: { select: { kind: true, activityId: true } },
    },
  });
  if (!a) throw notFound("AT");
  if (!actor.leader && a.hunter?.id !== actor.memberId) throw new ApiError(403, "Esta AT é de outro hunter");
  const { events, pipedriveActivities, ...rest } = a;
  return { ...toItem(rest as AtRow), events, pipedriveActivities };
}

const candidateSelect = { id: true, memberId: true, status: true, member: { select: { displayName: true } }, contact: { select: { name: true, company: { select: { name: true } } } } } as const;

/**
 * Reconciliation queue with suggestions (prototype 5.9): approaches with a similar name (of the AT's
 * hunter when known, else anyone's), not discarded.
 */
export async function listReconciliation() {
  const ats = await prisma.at.findMany({ where: { approachId: null }, orderBy: { bookedAt: "desc" }, select: atSelect });
  const items = await Promise.all(ats.map(async (a) => {
    const words = personNameKey(a.prospectNameRaw).split(" ").filter((w) => w.length > 2);
    const rows = words.length ? await prisma.approach.findMany({
      where: { status: { not: "DISCARDED" }, ...(a.hunter && { memberId: a.hunter.id }), contact: { OR: words.map((w) => ({ nameKey: { contains: w } })) } },
      select: candidateSelect, take: 200,
    }) : [];
    const suggestions = suggestionsFor({ prospect: a.prospectNameRaw, company: a.companyNameRaw }, rows.map((r) => ({
      approachId: r.id, memberId: r.memberId, hunter: r.member.displayName, status: r.status, contactName: r.contact.name, companyName: r.contact.company?.name ?? null,
    })));
    return { ...toItem(a), suggestions };
  }));
  return { items, total: items.length };
}

/** "Escolher outra": approaches by contact or company name, for the LO's search. */
export async function searchApproaches(q: string) {
  const term = q.trim();
  if (term.length < 2) return [];
  const rows = await prisma.approach.findMany({
    where: { status: { not: "DISCARDED" }, contact: { OR: [{ name: { contains: term, mode: "insensitive" } }, { company: { name: { contains: term, mode: "insensitive" } } }] } },
    orderBy: { importedAt: "desc" }, select: candidateSelect, take: 20,
  });
  return rows.map((r) => ({ approachId: r.id, memberId: r.memberId, hunter: r.member.displayName, status: r.status, contactName: r.contact.name, companyName: r.contact.company?.name ?? null }));
}

/** "Vincular a esta abordagem": the AT leaves the queue (hunter = the approach's, B17a). */
export async function reconcileAt(id: string, approachId: string, byMemberId: string | null, now = new Date()) {
  const { timezone } = await loadCadenceContext(now);
  await prisma.$transaction(async (tx) => {
    const { count } = await tx.at.updateMany({ where: { id, approachId: null }, data: { updatedAt: now } });
    if (count !== 1) {
      if (!(await tx.at.findUnique({ where: { id }, select: { id: true } }))) throw notFound("AT");
      throw new ApiError(409, "Esta AT já está vinculada");
    }
    await linkAt(tx, id, approachId, now, timezone, { reconciledAt: now, reconciledById: byMemberId });
  });
  return { reconciled: id, approachId };
}

/** "Definir hunter" when the skill sent an unknown login: narrows the suggestions; still in the queue. */
export async function setAtHunter(id: string, memberId: string) {
  const member = await prisma.member.findUnique({ where: { id: memberId }, select: { id: true } });
  if (!member) throw notFound("Pessoa");
  const { count } = await prisma.at.updateMany({ where: { id, approachId: null }, data: { hunterId: memberId } });
  if (count !== 1) {
    if (!(await prisma.at.findUnique({ where: { id }, select: { id: true } }))) throw notFound("AT");
    throw new ApiError(409, "Esta AT já está vinculada: o hunter é o da abordagem");
  }
  return { id, hunterId: memberId };
}
