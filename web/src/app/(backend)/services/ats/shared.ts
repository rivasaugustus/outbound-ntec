import prisma from "@/backend/services/db";
import type { Prisma } from "@/generated/prisma/client";
import { ApiError } from "@/utils/api/server/apiError";
import { summaryOf } from "@/lib/outbound/ats";
import { ymdDate } from "@/lib/outbound/dates";
import { todayYmd } from "@/lib/date-only";
import { pendingResumption, planSelect } from "@/backend/services/queue";

// Pieces every AT writer shares (skill, reconciliation, later the Pipedrive sync).

export type Tx = Prisma.TransactionClient;

/** Recomputes the AT's summary from its log, in the same transaction as the event (DM-05). */
export async function refreshSummary(tx: Tx, atId: string) {
  const events = await tx.atEvent.findMany({ where: { atId }, select: { type: true, occurredAt: true, createdAt: true, newScheduledFor: true, pipedriveStageId: true } });
  const s = summaryOf(events);
  const lastStatus = events.filter((e) => e.type !== "PIPEDRIVE_STAGE").sort((a, b) => b.occurredAt.getTime() - a.occurredAt.getTime())[0];
  await tx.at.update({
    where: { id: atId },
    data: { status: s.status, ...(s.scheduledCurrent && { scheduledCurrent: s.scheduledCurrent }), statusAt: s.status === "SCHEDULED" ? null : lastStatus?.occurredAt ?? null, pipedriveStageId: s.pipedriveStageId },
  });
  return s;
}

/**
 * The person a login names: `member.login`, then an alias equal to the login (dots as spaces), then
 * the e-mail prefix (old app), among active people. Only when exactly one matches.
 */
export async function memberByLogin(login: string | null): Promise<{ id: string; login: string | null } | null> {
  if (!login) return null;
  const exact = await prisma.member.findUnique({ where: { login }, select: { id: true, login: true } });
  if (exact) return exact;
  const spaced = login.replace(/\./g, " ");
  const all = await prisma.member.findMany({ where: { active: true }, select: { id: true, login: true, email: true, aliases: true, displayName: true } });
  const fold = (s: string) => s.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase().replace(/\s+/g, " ").trim();
  const byAlias = all.filter((m) => [...m.aliases, m.displayName].some((a) => fold(a) === fold(spaced)));
  if (byAlias.length === 1) return { id: byAlias[0].id, login: byAlias[0].login };
  const byEmail = all.filter((m) => m.email.toLowerCase().split("@")[0] === login);
  return byEmail.length === 1 ? { id: byEmail[0].id, login: byEmail[0].login } : null;
}

/** The cycle an AT booked on `day` counts in (B17): the period whose dates contain it. */
export async function cycleOn(day: string): Promise<string | null> {
  const d = ymdDate(day);
  const c = await prisma.cycle.findFirst({
    where: { startsOn: { lte: d }, OR: [{ endsOn: null }, { endsOn: { gte: d } }] },
    orderBy: [{ startsOn: "desc" }], select: { id: true },
  });
  return c?.id ?? null;
}

const linkSelect = { ...planSelect, responses: { select: { round: true } } } as const;

/**
 * Links an AT to an approach (skill auto-link or LO reconciliation), in the caller's transaction:
 * the approach goes to AT_BOOKED; a round without a reply gets a positive one on the booking day
 * (user decision 2026-12-05; origin = the last touch sent this round, else 0); a pending retomada is
 * resolved; the company lock is extended (B5); the AT gets the approach's hunter (B17a) and contact.
 * Every stamp uses the same `now`, so an undo can find what this link created.
 */
export async function linkAt(tx: Tx, atId: string, approachId: string, now: Date, timezone: string, extra: Prisma.AtUncheckedUpdateInput = {}) {
  const a = await tx.approach.findUnique({ where: { id: approachId }, select: { ...linkSelect, contactId: true } });
  if (!a) throw new ApiError(404, "Abordagem não encontrada");
  if (a.status === "DISCARDED") throw new ApiError(409, "Esta abordagem foi descartada: restaure antes de vincular");
  if (!a.responses.some((r) => r.round === a.currentRound)) {
    const sent = a.touches.filter((t) => t.round === a.currentRound && t.sentOn && !t.skipped).sort((x, y) => y.step - x.step)[0];
    await tx.contactResponse.create({ data: { approachId, round: a.currentRound, kind: "POSITIVE", respondedOn: ymdDate(todayYmd(timezone, now)), originStep: sent?.step ?? 0, registeredAt: now } });
  }
  await tx.approach.update({ where: { id: approachId }, data: { status: "AT_BOOKED", closedAt: null, closeReason: null } });
  const pending = pendingResumption(a);
  if (pending) await tx.resumption.updateMany({ where: { id: pending.id, resumedAt: null }, data: { resumedAt: now } });
  if (a.companyProspectionId) await tx.companyProspection.update({ where: { id: a.companyProspectionId }, data: { lastActivityAt: now } });
  await tx.at.update({ where: { id: atId }, data: { approachId, contactId: a.contactId, hunterId: a.memberId, ...extra } });
  return { memberId: a.memberId };
}
