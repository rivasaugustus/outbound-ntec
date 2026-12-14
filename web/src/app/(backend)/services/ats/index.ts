import prisma from "@/backend/services/db";
import type { Prisma } from "@/generated/prisma/client";
import type { AtSource, AtStatus } from "@/generated/prisma/enums";
import { ApiError, notFound } from "@/utils/api/server/apiError";
import { suggestionsFor } from "@/lib/outbound/ats";
import { personNameKey } from "@/lib/outbound/linkedin";
import { addDays, dayStartUtc } from "@/lib/date-only";
import { ymdOf } from "@/backend/services/queue";
import { loadCadenceContext } from "@/backend/services/queue";
import { mondayOf } from "@/backend/services/metrics/hunter-week";
import { linkAt } from "./shared";

// ATs (A4a): list and detail (hunters see their own, leadership everything), and the LO's
// reconciliation queue (B16): ATs imported from the Pipedrive cards that no approach matched.

export type AtActor = { memberId: string | null; leader: boolean };
export type ListAtsQuery = { cycleId?: string; weekId?: string; memberId?: string; status?: AtStatus; queue?: boolean; period?: "week" | "cycle"; meeting?: "this" | "next" };

/** In the LO's queue: no approach and not marked as a referral / e-mail AT (B16a). */
const IN_QUEUE = { approachId: null, externalSource: null } as const satisfies Prisma.AtWhereInput;

const atSelect = {
  id: true, type: true, status: true, bookedAt: true, scheduledOriginal: true, scheduledCurrent: true, statusAt: true, origin: true, cycleId: true,
  prospectNameRaw: true, companyNameRaw: true, hunterRaw: true, cnRaw: true, channelRaw: true, approachId: true, externalSource: true, reconciledAt: true,
  pipedriveDealId: true, pipedriveStageId: true,
  hunter: { select: { id: true, displayName: true } }, cn: { select: { id: true, displayName: true } },
  contact: { select: { id: true, name: true, company: { select: { id: true, name: true } } } },
  _count: { select: { events: { where: { type: "RESCHEDULED" } } } },
} as const satisfies Prisma.AtSelect;

type AtRow = Prisma.AtGetPayload<{ select: typeof atSelect }>;
const toItem = ({ _count, ...a }: AtRow) => ({ ...a, reschedules: _count.events, inQueue: !a.approachId && !a.externalSource });

function scope(q: Pick<ListAtsQuery, "memberId">, actor: AtActor): Prisma.AtWhereInput {
  if (!actor.leader) {
    if (!actor.memberId) throw new ApiError(400, "Seu usuário não tem cadastro de pessoa: peça ao GC");
    if (q.memberId && q.memberId !== actor.memberId) throw new ApiError(403, "Só a liderança vê as ATs de outro hunter");
    return { hunterId: actor.memberId };
  }
  return q.memberId ? { hunterId: q.memberId } : {};
}

/** Pipedrive stage names; an id the table doesn't know shows as "etapa N" (as the sync's reasons). */
async function stageNames() {
  const rows = await prisma.pipedriveStage.findMany({ select: { stageId: true, name: true } });
  const names = new Map(rows.map((r) => [r.stageId, r.name]));
  return (id: number | null) => (id === null ? null : names.get(id) ?? `etapa ${id}`);
}

type Period = { kind: "week" | "cycle"; cycle: { id: string; code: string; name: string }; week: { number: number; startsOn: Date; endsOn: Date } | null };

/**
 * The period of the screen: the cycle and week the header shows (`cycleId` / `weekId`, from the app
 * shell), else the active cycle and its week that contains today. "week" without a week → the whole
 * cycle. An AT counts in the week it was booked (B17), by São Paulo day.
 */
async function periodFilter(kind: "week" | "cycle", ids: Pick<ListAtsQuery, "cycleId" | "weekId">, today: string, timezone: string): Promise<{ period: Period | null; where: Prisma.AtWhereInput }> {
  const select = { id: true, code: true, name: true, weeks: { orderBy: { number: "asc" }, select: { id: true, number: true, startsOn: true, endsOn: true } } } as const;
  const cycle = ids.cycleId
    ? await prisma.cycle.findUnique({ where: { id: ids.cycleId }, select })
    : await prisma.cycle.findFirst({ where: { status: "ACTIVE" }, orderBy: { startsOn: "desc" }, select });
  if (!cycle) return { period: null, where: { id: { in: [] } } };
  const { weeks, ...c } = cycle;
  const found = kind !== "week" ? null
    : ids.weekId ? weeks.find((w) => w.id === ids.weekId) ?? null
    : weeks.find((w) => ymdOf(w.startsOn) <= today && today <= ymdOf(w.endsOn)) ?? null;
  if (!found) return { period: { kind: "cycle", cycle: c, week: null }, where: { cycleId: c.id } };
  const { id: _id, ...week } = found;
  return {
    period: { kind: "week", cycle: c, week },
    where: { bookedAt: { gte: dayStartUtc(ymdOf(week.startsOn), timezone), lt: dayStartUtc(addDays(ymdOf(week.endsOn), 1), timezone) } },
  };
}

/**
 * Meetings of this or next calendar week (Monday → Sunday, São Paulo), by the current meeting time:
 * the CN's agenda (B6c). Calendar weeks, not `Week` rows, so "next" exists at the end of a cycle.
 */
function meetingFilter(which: "this" | "next", today: string, timezone: string) {
  const monday = addDays(mondayOf(today), which === "next" ? 7 : 0);
  return {
    meetingWeek: { monday, sunday: addDays(monday, 6) },
    where: { scheduledCurrent: { gte: dayStartUtc(monday, timezone), lt: dayStartUtc(addDays(monday, 7), timezone) } } satisfies Prisma.AtWhereInput,
  };
}

/**
 * ATs newest booked first (by meeting time, soonest first, with `meeting`). `queue` = only the reconciliation queue. `period` = the active cycle's
 * current week or the whole cycle, with the numbers strip of the ATs screen (prototype 5.8).
 */
export async function listAts(q: ListAtsQuery, actor: AtActor, now = new Date()) {
  const { today, timezone } = await loadCadenceContext(now);
  if (q.period && q.meeting) throw new ApiError(400, "Use period ou meeting, não os dois");
  const { period, where: inPeriod } = q.period ? await periodFilter(q.period, q, today, timezone) : { period: null, where: {} };
  const meeting = q.meeting ? meetingFilter(q.meeting, today, timezone) : null;
  const where: Prisma.AtWhereInput = {
    ...scope(q, actor), ...inPeriod, ...meeting?.where, ...(q.cycleId && !q.period && { cycleId: q.cycleId }), ...(q.status && { status: q.status }), ...(q.queue && IN_QUEUE),
  };
  const [rows, stageOf] = await Promise.all([prisma.at.findMany({ where, orderBy: meeting ? { scheduledCurrent: "asc" } : { bookedAt: "desc" }, select: atSelect, take: 1000 }), stageNames()]);
  const items = rows.map((r) => ({ ...toItem(r), stageName: stageOf(r.pipedriveStageId) }));
  const of = (s: AtStatus) => items.filter((a) => a.status === s).length;
  return {
    today, period, meetingWeek: meeting?.meetingWeek ?? null, items,
    // "remarcadas" isn't a status: ATs moved at least once (a reschedule doesn't count the AT again)
    counts: { booked: items.length, done: of("DONE"), noShow: of("NO_SHOW"), canceled: of("CANCELED"), rescheduled: items.filter((a) => a.reschedules > 0).length, inQueue: items.filter((a) => a.inQueue).length },
  };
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
  const stageOf = await stageNames();
  return { ...toItem(rest as AtRow), stageName: stageOf(a.pipedriveStageId), events: events.map((e) => ({ ...e, stageName: stageOf(e.pipedriveStageId) })), pipedriveActivities };
}

const candidateSelect = { id: true, memberId: true, status: true, member: { select: { displayName: true } }, contact: { select: { name: true, company: { select: { name: true } } } } } as const;

/**
 * Reconciliation queue with suggestions (prototype 5.9): approaches with a similar name (of the AT's
 * hunter when known, else anyone's), not discarded.
 */
export async function listReconciliation() {
  const ats = await prisma.at.findMany({ where: IN_QUEUE, orderBy: { bookedAt: "desc" }, select: atSelect });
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

/** Size of the reconciliation queue, for the sidebar (no suggestions: cheap). */
export async function countReconciliation() {
  return { total: await prisma.at.count({ where: IN_QUEUE }) };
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
    const { count } = await tx.at.updateMany({ where: { id, ...IN_QUEUE }, data: { updatedAt: now } });
    if (count !== 1) {
      if (!(await tx.at.findUnique({ where: { id }, select: { id: true } }))) throw notFound("AT");
      throw new ApiError(409, "Esta AT já saiu da fila de conciliação");
    }
    await linkAt(tx, id, approachId, now, timezone, { reconciledAt: now, reconciledById: byMemberId });
  });
  return { reconciled: id, approachId };
}

/** "Definir hunter" when the skill sent an unknown login: narrows the suggestions; still in the queue. */
export async function setAtHunter(id: string, memberId: string) {
  const member = await prisma.member.findUnique({ where: { id: memberId }, select: { id: true } });
  if (!member) throw notFound("Pessoa");
  const { count } = await prisma.at.updateMany({ where: { id, ...IN_QUEUE }, data: { hunterId: memberId } });
  if (count !== 1) {
    if (!(await prisma.at.findUnique({ where: { id }, select: { id: true } }))) throw notFound("AT");
    throw new ApiError(409, "Esta AT já saiu da fila de conciliação");
  }
  return { id, hunterId: memberId };
}

/**
 * "Indicação" / "Marcada por e-mail" (B16a): an AT booked outside the platform's cadence leaves the queue
 * without an approach. It keeps counting for its hunter (ATs of the week, Competição), so the hunter must be set.
 */
export async function markAtExternal(id: string, source: AtSource, byMemberId: string | null, now = new Date()) {
  const { count } = await prisma.at.updateMany({
    where: { id, ...IN_QUEUE, hunterId: { not: null } },
    data: { externalSource: source, reconciledAt: now, reconciledById: byMemberId },
  });
  if (count !== 1) {
    const at = await prisma.at.findUnique({ where: { id }, select: { hunterId: true, approachId: true, externalSource: true } });
    if (!at) throw notFound("AT");
    if (at.approachId || at.externalSource) throw new ApiError(409, "Esta AT já saiu da fila de conciliação");
    throw new ApiError(400, "Defina o hunter antes: a AT conta para ele");
  }
  return { id, externalSource: source };
}
