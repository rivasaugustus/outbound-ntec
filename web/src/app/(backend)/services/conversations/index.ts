import prisma from "@/backend/services/db";
import type { CreateFollowUpInput, UpdateFollowUpInput } from "@/backend/schemas";
import { ApiError } from "@/utils/api/server/apiError";
import { ymdDate } from "@/lib/outbound/dates";
import { todayYmd } from "@/lib/date-only";
import { loadCadenceContext, ownerOnly, ymdOf, type Actor } from "@/backend/services/queue";

// Conversas (B12, A3c): approaches with a positive reply, the hunter's follow-up tasks until the AT
// is booked (A4) or the hunter closes the conversation (CONVERSATION_CLOSED). Closing leaves the
// open tasks as they are; lists only show tasks of open conversations.

const needMember = (memberId: string | null) => {
  if (!memberId) throw new ApiError(400, "Seu usuário não tem cadastro de pessoa: peça ao GC");
  return memberId;
};
const taskSelect = { id: true, approachId: true, title: true, dueOn: true, doneAt: true, createdAt: true } as const;
const taskOut = (t: { id: string; approachId: string; title: string; dueOn: Date; doneAt: Date | null; createdAt: Date }, today: string) => {
  const dueOn = ymdOf(t.dueOn);
  return { ...t, dueOn, late: !t.doneAt && dueOn < today };
};

/** The hunter's open conversations: the reply and the next open follow-up. No follow-up yet first, then by due date. */
export async function listConversations(memberId: string | null, now = new Date()) {
  const me = needMember(memberId);
  const ctx = await loadCadenceContext(now);
  const rows = await prisma.approach.findMany({
    where: { memberId: me, status: "CONVERSATION" },
    select: {
      id: true, currentRound: true,
      responses: { select: { round: true, respondedOn: true, originStep: true } },
      followUps: { where: { doneAt: null }, orderBy: { dueOn: "asc" }, select: taskSelect },
      contact: {
        select: {
          id: true, name: true, jobTitle: true, headline: true, phone: true,
          company: { select: { id: true, name: true } },
          persona: { select: { id: true, label: true } }, personaSuggested: { select: { id: true, label: true } },
        },
      },
    },
  });
  const label = new Map(ctx.steps.map((s) => [s.step, s.label]));
  const items = rows.map(({ responses, followUps, contact: c, ...a }) => {
    const r = responses.find((x) => x.round === a.currentRound) ?? null;
    const next = followUps[0] ? taskOut(followUps[0], ctx.today) : null;
    return {
      approachId: a.id, round: a.currentRound,
      response: r && { respondedOn: ymdOf(r.respondedOn), originStep: r.originStep, via: r.originStep ? label.get(r.originStep) ?? `Toque ${r.originStep}` : "Antes do primeiro toque" },
      nextFollowUp: next, openFollowUps: followUps.length,
      contact: { id: c.id, name: c.name, jobTitle: c.jobTitle, headline: c.headline, phone: c.phone, company: c.company, persona: c.persona ?? c.personaSuggested, personaConfirmed: !!c.persona },
    };
  });
  items.sort((x, y) => Number(!!x.nextFollowUp) - Number(!!y.nextFollowUp)
    || (x.nextFollowUp?.dueOn ?? "").localeCompare(y.nextFollowUp?.dueOn ?? "")
    || x.contact.name.localeCompare(y.contact.name, "pt-BR"));
  return { today: ctx.today, items, lateFollowUps: items.filter((i) => i.nextFollowUp?.late).length, booked: await bookedOf(me, now) };
}

const BOOKED_DAYS = 14;

/**
 * The board's "AT marcada" column (B5c): the hunter's approaches with an AT still scheduled, or with
 * the meeting in the last 14 days (older ones live in ATs), next meeting first.
 */
async function bookedOf(memberId: string, now: Date) {
  const since = new Date(now.getTime() - BOOKED_DAYS * 86_400_000);
  const recent = { OR: [{ status: "SCHEDULED" as const }, { scheduledCurrent: { gte: since } }] };
  const rows = await prisma.approach.findMany({
    where: { memberId, status: "AT_BOOKED", ats: { some: recent } },
    select: {
      id: true,
      contact: { select: { name: true, company: { select: { name: true } } } },
      ats: { where: recent, orderBy: { bookedAt: "desc" }, take: 1, select: { id: true, status: true, scheduledCurrent: true } },
    },
  });
  return rows.filter((r) => r.ats[0])
    .map((r) => ({ approachId: r.id, name: r.contact.name, company: r.contact.company?.name ?? null, at: r.ats[0] }))
    .sort((a, b) => a.at.scheduledCurrent.getTime() - b.at.scheduledCurrent.getTime());
}

/** "Encerrar conversa": the hunter gives up on booking the AT. */
export async function closeConversation(approachId: string, actor: Actor, now = new Date()) {
  const a = await prisma.approach.findUnique({ where: { id: approachId }, select: { id: true, memberId: true, status: true } });
  ownerOnly(a, actor);
  const { count } = await prisma.approach.updateMany({ where: { id: approachId, status: "CONVERSATION" }, data: { status: "DONE", closedAt: now, closeReason: "CONVERSATION_CLOSED" } });
  if (count !== 1) throw new ApiError(409, "Este contato não está em conversa");
  return { closed: approachId };
}

/** "Desfazer" the close, same day: back to CONVERSATION. */
export async function reopenConversation(approachId: string, actor: Actor, now = new Date()) {
  const a = await prisma.approach.findUnique({ where: { id: approachId }, select: { id: true, memberId: true, status: true, closeReason: true, closedAt: true } });
  ownerOnly(a, actor);
  const ctx = await loadCadenceContext(now);
  if (a.status !== "DONE" || a.closeReason !== "CONVERSATION_CLOSED" || !a.closedAt) throw new ApiError(409, "Esta conversa não foi encerrada");
  if (todayYmd(ctx.timezone, a.closedAt) !== ctx.today) throw new ApiError(409, "Só dá para desfazer no mesmo dia");
  const { count } = await prisma.approach.updateMany({ where: { id: approachId, status: "DONE", closeReason: "CONVERSATION_CLOSED" }, data: { status: "CONVERSATION", closedAt: null, closeReason: null } });
  if (count !== 1) throw new ApiError(409, "Esta conversa não foi encerrada");
  return { reopened: approachId };
}

/** Open follow-ups of the hunter's open conversations; with `approachId`, every task of that approach. */
export async function listFollowUps(actor: Actor, approachId?: string, now = new Date()) {
  const me = needMember(actor.memberId);
  if (approachId) ownerOnly(await prisma.approach.findUnique({ where: { id: approachId }, select: { memberId: true } }), actor);
  const [{ today }, rows] = await Promise.all([
    loadCadenceContext(now),
    prisma.followUpTask.findMany({
      where: approachId ? { approachId } : { memberId: me, doneAt: null, approach: { status: "CONVERSATION" } },
      orderBy: [{ dueOn: "asc" }, { createdAt: "asc" }],
      select: { ...taskSelect, approach: { select: { contact: { select: { name: true } } } } },
    }),
  ]);
  return rows.map(({ approach, ...t }) => ({ ...taskOut(t, today), contactName: approach.contact.name }));
}

export async function createFollowUp({ approachId, title, dueOn }: CreateFollowUpInput, actor: Actor, now = new Date()) {
  const a = await prisma.approach.findUnique({ where: { id: approachId }, select: { memberId: true, status: true } });
  ownerOnly(a, actor);
  if (a.status !== "CONVERSATION") throw new ApiError(409, "Follow-up só para contato em conversa");
  const { today } = await loadCadenceContext(now);
  const t = await prisma.followUpTask.create({ data: { approachId, memberId: actor.memberId!, title, dueOn: ymdDate(dueOn) }, select: taskSelect });
  return taskOut(t, today);
}

async function ownTask(id: string, actor: Actor) {
  const t = await prisma.followUpTask.findUnique({ where: { id }, select: { id: true, memberId: true, doneAt: true } });
  ownerOnly(t, actor, "Follow-up");
  return t;
}

/** Edit the title/date, or tick it done (or not done). */
export async function updateFollowUp(id: string, { title, dueOn, done }: UpdateFollowUpInput, actor: Actor, now = new Date()) {
  const t = await ownTask(id, actor);
  const { today } = await loadCadenceContext(now);
  const updated = await prisma.followUpTask.update({
    where: { id },
    data: { title, dueOn: dueOn && ymdDate(dueOn), ...(done !== undefined && { doneAt: done ? t.doneAt ?? now : null }) },
    select: taskSelect,
  });
  return taskOut(updated, today);
}

export async function deleteFollowUp(id: string, actor: Actor) {
  await ownTask(id, actor);
  await prisma.followUpTask.delete({ where: { id } });
  return { deleted: id };
}

