import type { Prisma } from "@/generated/prisma/client";
import prisma from "@/backend/services/db";
import type { ListContactsQuery } from "@/backend/schemas";
import { ApiError } from "@/utils/api/server/apiError";
import type { NextTouch } from "@/lib/outbound/cadence";
import { loadCadenceContext, nextTouchesOf, planSelect } from "@/backend/services/queue/context";

// Contatos: one row per approach. A hunter sees only their own (B4); leadership sees everyone's
// (or one hunter's with memberId). Contacts are never deleted, only discarded.

export type Actor = { memberId: string | null; cycleId: string | null; leader: boolean };

export function scopeWhere(q: Pick<ListContactsQuery, "memberId" | "cycleId">, actor: Actor): Prisma.ApproachWhereInput {
  if (!actor.leader && q.memberId && q.memberId !== actor.memberId) throw new ApiError(403, "Só a liderança vê os contatos de outro hunter (B4)");
  const memberId = actor.leader ? q.memberId : actor.memberId;
  if (!actor.leader && !memberId) throw new ApiError(400, "Seu usuário não tem cadastro de pessoa: peça ao GC");
  const cycleId = q.cycleId ?? actor.cycleId;
  return { ...(memberId ? { memberId } : {}), ...(cycleId ? { cycleId } : {}) };
}

function filters(q: ListContactsQuery): Prisma.ApproachWhereInput[] {
  const and: Prisma.ApproachWhereInput[] = [];
  // discarded contacts leave the queue: shown only when asked for (Situação = Descartado)
  and.push(q.status ? { status: q.status } : { status: { not: "DISCARDED" } });
  if (q.weekId) and.push({ weekId: q.weekId });
  if (q.response === "NONE") and.push({ responses: { none: {} } });
  else if (q.response) and.push({ responses: { some: { kind: q.response } } });
  if (q.pending === "company") and.push({ contact: { companyId: null } });
  if (q.pending === "jobTitle") and.push({ contact: { jobTitle: "" } });
  if (q.pending === "phone") and.push({ contact: { OR: [{ phone: null }, { phone: "" }] } });
  if (q.resumption) and.push({ resumptions: { some: { resumedAt: null } } });
  if (q.q) and.push({ contact: { OR: [{ name: { contains: q.q, mode: "insensitive" } }, { company: { name: { contains: q.q, mode: "insensitive" } } }] } });
  return and;
}

export const rowSelect = {
  id: true, status: true, currentRound: true, connectedOn: true, cadenceStartOn: true, importedAt: true,
  week: { select: { id: true, number: true } },
  member: { select: { id: true, displayName: true } },
  contact: {
    select: {
      id: true, name: true, jobTitle: true, headline: true, phone: true, noWhatsapp: true,
      company: { select: { id: true, name: true, sector: { select: { name: true } }, subsector: { select: { name: true } } } },
      persona: { select: { id: true, label: true } },
      personaSuggested: { select: { id: true, label: true } },
    },
  },
  touches: { select: { step: true, round: true, skipped: true, isLate: true, sentOn: true }, orderBy: [{ round: "asc" }, { step: "asc" }] },
  responses: { select: { kind: true, respondedOn: true, originStep: true, round: true }, orderBy: { round: "desc" }, take: 1 },
  resumptions: { where: { resumedAt: null }, select: { resumeOn: true }, take: 1 },
} as const satisfies Prisma.ApproachSelect;

type Row = Prisma.ApproachGetPayload<{ select: typeof rowSelect }>;

/** Shapes a row for the client: persona = the confirmed one or the suggestion; missing-data flags. */
/** `nexts` = the due touches from the engine, one per track (B10b); `next` = the main one ("Próximo envio"). */
export function toItem({ contact, responses, resumptions, ...a }: Row, nexts: NextTouch[] = []) {
  const persona = contact.persona ?? contact.personaSuggested;
  const flags = [
    !contact.company && "sem empresa",
    !contact.jobTitle && "sem cargo",
    !contact.phone && !contact.noWhatsapp && "sem telefone",
  ].filter(Boolean) as string[];
  return {
    ...a,
    contact: { ...contact, persona, personaConfirmed: !!contact.persona, personaSuggested: undefined },
    response: responses[0] ?? null,
    pendingResumption: resumptions[0] ?? null,
    next: nexts[0] ?? null,
    dueSteps: nexts.map((n) => ({ step: n.step, late: n.late })),
    flags,
  };
}

export async function listContacts(q: ListContactsQuery, actor: Actor) {
  const where: Prisma.ApproachWhereInput = { AND: [scopeWhere(q, actor), ...filters(q)] };
  const [total, rows] = await Promise.all([
    prisma.approach.count({ where }),
    prisma.approach.findMany({
      where, select: rowSelect, orderBy: [{ importedAt: "desc" }, { contact: { name: "asc" } }],
      skip: (q.page - 1) * q.pageSize, take: q.pageSize,
    }),
  ]);
  const next = await nextTouches(rows.filter((r) => r.status === "IN_CADENCE").map((r) => r.id));
  return { total, page: q.page, pageSize: q.pageSize, items: rows.map((r) => toItem(r, next.get(r.id) ?? [])) };
}

/** Due touches of in-cadence approaches (one per track, main first), from the cadence engine (A3, B10b). */
export async function nextTouches(ids: string[]): Promise<Map<string, NextTouch[]>> {
  if (!ids.length) return new Map();
  const [ctx, rows] = await Promise.all([loadCadenceContext(), prisma.approach.findMany({ where: { id: { in: ids } }, select: planSelect })]);
  return new Map(rows.map((a) => [a.id, nextTouchesOf(a, ctx)] as const));
}

/** Ids of every approach matching the filter ("Selecionar todos os N do filtro"), capped. */
export async function listContactIds(q: ListContactsQuery, actor: Actor, cap = 1000): Promise<string[]> {
  const rows = await prisma.approach.findMany({ where: { AND: [scopeWhere(q, actor), ...filters(q)] }, select: { id: true }, take: cap });
  return rows.map((r) => r.id);
}
