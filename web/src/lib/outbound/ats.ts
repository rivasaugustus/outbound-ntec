import type { AtEventType, AtStatus } from "@/generated/prisma/enums";
import { companyNameKey } from "./company-name";
import { personNameKey } from "./linkedin";

// ATs (A4a). The summary of an AT (status, current time, Pipedrive stage) comes from its
// append-only log (DM-05), recomputed by the service in the same transaction as each event.
// Ported from the old app (siteProspec-o src/lib/ats.ts `resumoAt`).

export type AtLogEvent = { type: AtEventType; occurredAt: Date; createdAt: Date; newScheduledFor: Date | null; pipedriveStageId: number | null };
export type AtSummary = { status: AtStatus; scheduledCurrent: Date | null; pipedriveStageId: number | null; reschedules: number };

const BACK_TO_SCHEDULED: AtEventType[] = ["BOOKED", "RESCHEDULED", "REOPENED"];
const STATUS_OF: Partial<Record<AtEventType, AtStatus>> = { DONE: "DONE", NO_SHOW: "NO_SHOW", CANCELED: "CANCELED" };

/** Each field comes from the latest event by `occurredAt` (then `createdAt`), so late arrivals don't break it. */
export function summaryOf(events: readonly AtLogEvent[]): AtSummary {
  const newest = [...events].sort((a, b) => b.occurredAt.getTime() - a.occurredAt.getTime() || b.createdAt.getTime() - a.createdAt.getTime());
  const lastStatus = newest.find((e) => e.type !== "PIPEDRIVE_STAGE");
  const lastTime = newest.find((e) => e.type === "BOOKED" || e.type === "RESCHEDULED");
  const lastStage = newest.find((e) => e.type === "PIPEDRIVE_STAGE");
  return {
    status: !lastStatus || BACK_TO_SCHEDULED.includes(lastStatus.type) ? "SCHEDULED" : STATUS_OF[lastStatus.type] ?? "SCHEDULED",
    scheduledCurrent: lastTime?.newScheduledFor ?? null,
    pipedriveStageId: lastStage?.pipedriveStageId ?? null,
    reschedules: events.filter((e) => e.type === "RESCHEDULED").length,
  };
}

/** Same company for the card import and reconciliation: equal keys, or one contains the other (old app). */
export function sameCompany(a: string, b: string): boolean {
  const x = companyNameKey(a);
  const y = companyNameKey(b);
  return !!x && !!y && (x === y || x.includes(y) || y.includes(x));
}

export type ApproachCandidate = { approachId: string; memberId: string; contactName: string; companyName: string | null };
/** With the contact, status and import time, approaches of one contact in several cycles can be told apart. */
export type MatchCandidate = ApproachCandidate & { contactId?: string; open?: boolean; importedAt?: Date };

/**
 * The approach an AT belongs to: same person name and a compatible company (or none on the contact).
 * One match links. Several approaches of the same contact (the hunter met them again in another
 * cycle) → the open one, else the most recent. Any other doubt → null (reconciliation queue, B16).
 */
export function approachForAt(at: { prospect: string; company: string }, candidates: readonly MatchCandidate[]): string | null {
  const name = personNameKey(at.prospect);
  if (!name) return null;
  const fit = candidates.filter((c) => personNameKey(c.contactName) === name && (!c.companyName?.trim() || sameCompany(c.companyName, at.company)));
  if (fit.length === 1) return fit[0].approachId;
  if (!fit.length || !fit[0].contactId || fit.some((c) => c.contactId !== fit[0].contactId)) return null;
  const open = fit.filter((c) => c.open);
  const pool = open.length ? open : fit;
  if (open.length > 1) return null;
  return [...pool].sort((a, b) => (b.importedAt?.getTime() ?? 0) - (a.importedAt?.getTime() ?? 0))[0].approachId;
}

const words = (s: string) => new Set(personNameKey(s).split(" ").filter((w) => w.length > 1));

/**
 * Reconciliation suggestions (prototype 5.9): approaches with a similar name, best first, with a level.
 * Score = shared name words / words of the longer name, +0.3 with a compatible company; ≥ 0.4 to show.
 */
export function suggestionsFor<C extends ApproachCandidate>(at: { prospect: string; company: string }, candidates: readonly C[], max = 3) {
  const target = words(at.prospect);
  if (!target.size) return [];
  return candidates
    .map((c) => {
      const w = words(c.contactName);
      const shared = [...target].filter((x) => w.has(x)).length;
      const company = !!c.companyName && sameCompany(c.companyName, at.company);
      const score = shared / Math.max(target.size, w.size, 1) + (company ? 0.3 : 0);
      return { ...c, score: Math.round(score * 100) / 100, level: score >= 1 ? ("alta" as const) : score >= 0.7 ? ("média" as const) : ("baixa" as const) };
    })
    .filter((s) => s.score >= 0.4)
    .sort((a, b) => b.score - a.score || a.contactName.localeCompare(b.contactName, "pt-BR"))
    .slice(0, max);
}
