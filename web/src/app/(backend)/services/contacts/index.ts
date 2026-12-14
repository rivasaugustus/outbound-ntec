import prisma from "@/backend/services/db";
import type { UpdateContactInput } from "@/backend/schemas";
import { ApiError, notFound } from "@/utils/api/server/apiError";
import { getBlockStatus } from "@/backend/services/company-blocks";
import { personNameKey } from "@/lib/outbound/linkedin";
import { todayInTimezone } from "@/lib/outbound/dates";
import { loadCadenceContext } from "@/backend/services/queue/context";
import { reconcileCadence } from "@/backend/services/queue/reconcile";
import { canReply } from "@/backend/services/responses";
import { nextTouches, rowSelect, toItem, type Actor } from "./list";

export { listContacts, listContactIds, type Actor } from "./list";

/** The approach, if the caller may see/edit it: its hunter, or leadership (B4). */
async function ownApproach(id: string, actor: Actor) {
  const a = await prisma.approach.findUnique({ where: { id }, select: { id: true, memberId: true, contactId: true, status: true, cadenceStartOn: true } });
  if (!a) throw notFound("Contato");
  if (!actor.leader && a.memberId !== actor.memberId) throw new ApiError(403, "Este contato é de outro hunter");
  return a;
}

/**
 * Contact drawer: data, the approach's history (for the timeline) and other approaches of the same person.
 * `today` is the server's (the reply dialog's max date); `canReply` = its hunter may "Registrar resposta" (B4c).
 */
export async function getContactDetail(id: string, actor: Actor, now = new Date()) {
  const a = await ownApproach(id, actor);
  const [ctx, row, history, others] = await Promise.all([
    loadCadenceContext(now),
    prisma.approach.findUniqueOrThrow({ where: { id }, select: rowSelect }),
    prisma.approach.findUniqueOrThrow({
      where: { id },
      select: {
        closeReason: true,
        cycle: { select: { code: true } },
        touches: { select: { step: true, round: true, channel: true, plannedOn: true, sentOn: true, isLate: true, skipped: true, template: { select: { code: true, version: true } } }, orderBy: [{ round: "asc" }, { step: "asc" }] },
        responses: { select: { kind: true, respondedOn: true, originStep: true, round: true }, orderBy: { round: "asc" } },
        resumptions: { select: { resumeOn: true, reason: true, createdAt: true, resumedAt: true, startedRound: true }, orderBy: { createdAt: "asc" } },
        followUps: { select: { id: true, title: true, dueOn: true, doneAt: true }, orderBy: { dueOn: "asc" } },
      },
    }),
    prisma.approach.findMany({
      where: { contactId: a.contactId, id: { not: id } },
      orderBy: { importedAt: "desc" },
      select: { id: true, status: true, importedAt: true, closedAt: true, cycle: { select: { code: true } }, member: { select: { displayName: true } }, _count: { select: { touches: true } } },
    }),
  ]);
  const next = row.status === "IN_CADENCE" ? (await nextTouches([id])).get(id) ?? [] : [];
  const replyable = a.memberId === actor.memberId && canReply({ status: row.status, closeReason: history.closeReason });
  return { ...toItem(row, next), today: ctx.today, canReply: replyable, history, otherApproaches: others };
}

/**
 * "Salvar alterações". A new company must be the approach's hunter's and not blocked (B5); giving a
 * company to a "sem empresa" contact starts its cadence today and links the prospection.
 */
export async function updateContact(id: string, data: UpdateContactInput, actor: Actor, now = new Date()) {
  const a = await ownApproach(id, actor);
  const { name, companyId, ...rest } = data;
  let startCadence: { companyProspectionId: string } | null = null;

  if (companyId) {
    const prospection = await prisma.companyProspection.findFirst({ where: { companyId, memberId: a.memberId }, orderBy: [{ prospectedOn: "desc" }, { lastActivityAt: "desc" }], select: { id: true } });
    if (!prospection) throw new ApiError(400, "A empresa não é deste hunter: cadastre-a em Empresas");
    const block = await getBlockStatus(companyId, a.memberId, now);
    if (block.blocked) throw new ApiError(409, block.kind === "manual" ? `Empresa bloqueada: ${block.reason}` : `Empresa bloqueada: ${block.by} trabalha nela`);
    if (a.status === "WAITING" && !a.cadenceStartOn) startCadence = { companyProspectionId: prospection.id };
  }

  // "sem WhatsApp" and the phone decide which steps apply (WhatsApp, call): close or reopen to match
  const ctx = rest.noWhatsapp !== undefined || rest.phone !== undefined ? await loadCadenceContext(now) : null;
  await prisma.$transaction(async (tx) => {
    await tx.contact.update({
      where: { id: a.contactId },
      data: { ...rest, ...(name ? { name, nameKey: personNameKey(name) } : {}), ...(companyId !== undefined ? { companyId } : {}) },
    });
    if (startCadence) {
      await tx.approach.update({ where: { id }, data: { status: "IN_CADENCE", cadenceStartOn: todayInTimezone(undefined, now), companyProspectionId: startCadence.companyProspectionId } });
      await tx.companyProspection.update({ where: { id: startCadence.companyProspectionId }, data: { lastActivityAt: now } });
    }
    if (ctx) await reconcileCadence(tx, a.contactId, id, ctx, now);
  });
  return getContactDetail(id, actor);
}

async function assertAll(ids: string[], actor: Actor) {
  const rows = await prisma.approach.findMany({ where: { id: { in: ids } }, select: { id: true, memberId: true, status: true, cadenceStartOn: true } });
  if (rows.length !== ids.length) throw notFound("Contato");
  if (!actor.leader && rows.some((r) => r.memberId !== actor.memberId)) throw new ApiError(403, "Algum contato é de outro hunter");
  return rows;
}

/** Statuses a contact can be discarded from: still in the queue. Conversation/AT/done are closed by their own flows. */
const DISCARDABLE = ["WAITING", "IN_CADENCE"] as const;

/**
 * "Descartar": leaves the queue; never deleted. Only queue statuses are discarded (so "Desfazer" can
 * restore them exactly); returns the ids it changed, which is what the undo sends back.
 */
export async function discardContacts(ids: string[], actor: Actor, now = new Date()) {
  const rows = await assertAll(ids, actor);
  const changed = rows.filter((r) => (DISCARDABLE as readonly string[]).includes(r.status)).map((r) => r.id);
  if (changed.length) {
    await prisma.approach.updateMany({
      where: { id: { in: changed }, status: { in: [...DISCARDABLE] } },
      data: { status: "DISCARDED", closedAt: now, closeReason: "DISCARDED" },
    });
  }
  return { discarded: changed, skipped: ids.length - changed.length };
}

/** "Desfazer" a discard: back to cadence (if it had started) or waiting. */
export async function restoreContacts(ids: string[], actor: Actor) {
  const rows = await assertAll(ids, actor);
  const back = rows.filter((r) => r.status === "DISCARDED");
  await prisma.$transaction(back.map((r) => prisma.approach.update({
    where: { id: r.id },
    data: { status: r.cadenceStartOn ? "IN_CADENCE" : "WAITING", closedAt: null, closeReason: null },
  })));
  return { restored: back.length };
}
