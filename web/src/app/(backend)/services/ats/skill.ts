import prisma from "@/backend/services/db";
import { isUniqueViolation } from "@/utils/api/server/apiError";
import { approachForAt } from "@/lib/outbound/ats";
import { conferir, paraSkill, refRemarcacao, tasksInformadas, type Pedido, type PedidoConferir, type PedidoMarcar, type PedidoRemarcar } from "@/lib/outbound/ats-skill";
import { todayYmd } from "@/lib/date-only";
import { cycleOn, linkAt, memberByLogin, refreshSummary } from "./shared";

// POST /api/public/ats (the criar-card skill). Answers keep the old app's shape and status codes
// (`{ ok, ... }` / `{ ok: false, erro }`), see lib/outbound/ats-skill.ts.

export type SkillAnswer = { status: number; corpo: Record<string, unknown> };

const timezoneOf = async () => (await prisma.orgConfig.findUnique({ where: { id: 1 }, select: { timezone: true } }))?.timezone ?? "America/Sao_Paulo";

/** How a booking is written: the skill (now, SKILL) or Pipedrive (the card's creation time, CN by Pipedrive user). */
export type BookingOptions = {
  /** When the AT was booked: defines the week it counts in (B17). The skill uses now; Pipedrive the card's add_time. */
  bookedAt: Date;
  origin: "SKILL" | "PIPEDRIVE_WEBHOOK" | "PIPEDRIVE_SYNC";
  /** CN already resolved (Pipedrive: member.pipedriveUserId = deal owner); undefined = by login, like the skill. */
  cnId?: string | null;
  /** Hunter already resolved (Pipedrive: the Hunter option id, then its label); undefined/null = by login. */
  hunterId?: string | null;
};

/**
 * The `marcar` write, shared by the skill and the Pipedrive registration (plan 003): one AT per card
 * (unique pipedrive_deal_id), so every entry point is idempotent and they can never disagree.
 */
export async function gravarMarcacao(p: PedidoMarcar, o: BookingOptions): Promise<SkillAnswer> {
  const { bookedAt } = o;
  const ja = { status: 200, corpo: { ok: true, ja_existia: true, card: p.card } };
  if (await prisma.at.findUnique({ where: { pipedriveDealId: p.card }, select: { id: true } })) return ja;
  const [hunterByLogin, cnByLogin, timezone] = await Promise.all([o.hunterId ? null : memberByLogin(p.hunter), o.cnId === undefined ? memberByLogin(p.cn) : null, timezoneOf()]);
  const hunter = o.hunterId ? { id: o.hunterId } : hunterByLogin;
  const cnId = o.cnId === undefined ? cnByLogin?.id ?? null : o.cnId;
  const candidates = hunter
    ? (await prisma.approach.findMany({
        where: { memberId: hunter.id, status: { not: "DISCARDED" } },
        select: { id: true, memberId: true, cycleId: true, status: true, importedAt: true, contactId: true, contact: { select: { name: true, company: { select: { name: true } } } } },
      })).map((a) => ({
        approachId: a.id, memberId: a.memberId, cycleId: a.cycleId, contactName: a.contact.name, companyName: a.contact.company?.name ?? null,
        contactId: a.contactId, open: a.status !== "DONE", importedAt: a.importedAt,
      }))
    : [];
  const approachId = approachForAt({ prospect: p.prospect, company: p.empresa }, candidates);
  const cycleId = (await cycleOn(todayYmd(timezone, bookedAt))) ?? candidates.find((c) => c.approachId === approachId)?.cycleId ?? null;
  const when = new Date(p.agendada);
  try {
    await prisma.$transaction(async (tx) => {
      const at = await tx.at.create({
        data: {
          type: "DIAGNOSTICO", status: "SCHEDULED", bookedAt, scheduledOriginal: when, scheduledCurrent: when, origin: o.origin,
          hunterId: hunter?.id ?? null, cnId, hunterRaw: p.hunter, cnRaw: p.cn, cycleId,
          prospectNameRaw: p.prospect, companyNameRaw: p.empresa, jobTitleRaw: p.cargo, linkedinRaw: p.linkedin, channelRaw: p.canal,
          prospectingReason: p.motivo, fichaRaw: p.ficha, fichaMessage: p.mensagem,
          pipedriveDealId: p.card, pipedrivePersonId: p.pessoa, pipedriveOrgId: p.organizacao,
        },
        select: { id: true },
      });
      await tx.atEvent.create({ data: { atId: at.id, type: "BOOKED", occurredAt: bookedAt, newScheduledFor: when, origin: o.origin, author: p.hunter } });
      const tasks = tasksInformadas(p.tasks);
      if (tasks.length) await tx.atPipedriveActivity.createMany({ data: tasks.map((t) => ({ atId: at.id, ...t })) });
      if (approachId) await linkAt(tx, at.id, approachId, bookedAt, timezone);
    });
  } catch (e) {
    // only the card itself means "already there": another unique clash (a task id, a reply recorded
    // at the same moment) rolled the AT back, and the skill must see the error to retry
    if (isUniqueViolation(e) && (await prisma.at.findUnique({ where: { pipedriveDealId: p.card }, select: { id: true } }))) return ja;
    throw e;
  }
  return { status: 201, corpo: { ok: true, ja_existia: false, card: p.card, hunter_com_conta: !!hunter, contato_ligado: !!approachId } };
}

async function remarcar(p: PedidoRemarcar, now: Date): Promise<SkillAnswer> {
  const at = await prisma.at.findUnique({ where: { pipedriveDealId: p.card }, select: { id: true } });
  if (!at) return { status: 404, corpo: { ok: false, erro: `Nenhuma AT com o card ${p.card} na plataforma. Registre com acao "marcar".` } };
  const nova = new Date(p.nova);
  const tasks = tasksInformadas(p.tasks);
  let previous: Date;
  try {
    previous = await prisma.$transaction(async (tx) => {
      // same lock as the Pipedrive sync: the time is read and the event written while no sync runs
      await tx.$queryRaw`SELECT id FROM "at" WHERE id = ${at.id}::uuid FOR UPDATE`;
      const { scheduledCurrent } = await tx.at.findUniqueOrThrow({ where: { id: at.id }, select: { scheduledCurrent: true } });
      // a reschedule recreates the tasks: the informed kinds point to the new activities
      for (const t of tasks) {
        await tx.atPipedriveActivity.deleteMany({ where: { OR: [{ atId: at.id, kind: t.kind }, { activityId: t.activityId }] } });
        await tx.atPipedriveActivity.create({ data: { atId: at.id, ...t } });
      }
      if (scheduledCurrent.getTime() === nova.getTime()) return scheduledCurrent;
      await tx.atEvent.create({
        data: { atId: at.id, type: "RESCHEDULED", occurredAt: now, previousScheduledFor: scheduledCurrent, newScheduledFor: nova, reason: p.motivo ?? "Ficha de Remarcação", origin: "SKILL", pipedriveRef: refRemarcacao(p.card, p.nova) },
      });
      await refreshSummary(tx, at.id);
      return scheduledCurrent;
    });
  } catch (e) {
    if (!isUniqueViolation(e)) throw e; // same reference = already logged; answer from what the DB holds
    const now2 = await prisma.at.findUnique({ where: { id: at.id }, select: { scheduledCurrent: true } });
    if (now2?.scheduledCurrent.getTime() !== nova.getTime()) throw e;
    return { status: 200, corpo: { ok: true, ja_registrada: true, card: p.card, horario: paraSkill(nova) } };
  }
  // Already at that time (repeated request, or the Pipedrive webhook got there first): no new event.
  // The old app then replaced the webhook event's generic reason; at_event is append-only now (A4b).
  if (previous.getTime() === nova.getTime()) return { status: 200, corpo: { ok: true, ja_registrada: true, card: p.card, horario: paraSkill(nova) } };
  return { status: 200, corpo: { ok: true, ja_registrada: false, card: p.card, horario_anterior: paraSkill(previous), horario_novo: paraSkill(nova) } };
}

async function conferirAts(p: PedidoConferir): Promise<SkillAnswer> {
  const rows = await prisma.at.findMany({
    orderBy: { bookedAt: "asc" },
    select: {
      pipedriveDealId: true, companyNameRaw: true, prospectNameRaw: true, hunterRaw: true, cnRaw: true, channelRaw: true, status: true, scheduledCurrent: true,
      hunter: { select: { login: true } }, cn: { select: { login: true } }, pipedriveActivities: { select: { kind: true, activityId: true } },
    },
  });
  const ats = rows.map((a) => ({
    card: a.pipedriveDealId, empresa: a.companyNameRaw, prospect: a.prospectNameRaw, hunter: a.hunter?.login ?? a.hunterRaw, cn: a.cn?.login ?? a.cnRaw,
    canal: a.channelRaw, status: a.status, agendadaAtual: a.scheduledCurrent,
    tasks: Object.fromEntries(a.pipedriveActivities.map((t) => [t.kind, t.activityId])),
  }));
  return { status: 200, corpo: { ok: true, ats: conferir(ats, p) } };
}

export async function handleSkill(p: Pedido, now = new Date()): Promise<SkillAnswer> {
  if (p.acao === "marcar") return gravarMarcacao(p, { bookedAt: now, origin: "SKILL" });
  if (p.acao === "remarcar") return remarcar(p, now);
  return conferirAts(p);
}
