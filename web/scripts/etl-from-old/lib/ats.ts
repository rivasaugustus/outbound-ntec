// Pure rules of the ATs phase (C2c), unit-tested in tests/unit/lib/etl-ats.test.ts.
// mapping.md "ATs" and "Espelho do Pipedrive".

import { companyNameKey } from "../../../src/lib/outbound/company-name";
import { personNameKey } from "../../../src/lib/outbound/linkedin";
import { atTask, eventsFromPipedrive, taskTime, type PdActivity, type PdDeal, type PipedriveConfig, type PipedriveEvent } from "../../../src/lib/outbound/pipedrive";

export const AT_STATUS = { agendada: "SCHEDULED", realizada: "DONE", no_show: "NO_SHOW", cancelada: "CANCELED" } as const;
export const AT_TYPE = { diagnostico: "DIAGNOSTICO", aprofundamento: "APROFUNDAMENTO" } as const;
export const AT_ORIGIN = { app: "APP", skill: "SKILL", planilha: "IMPORT" } as const;
export const EVENT_TYPE = {
  marcada: "BOOKED", remarcada: "RESCHEDULED", no_show: "NO_SHOW", realizada: "DONE", cancelada: "CANCELED", reaberta: "REOPENED", etapa_pipedrive: "PIPEDRIVE_STAGE",
} as const;
export const EVENT_ORIGIN = { ...AT_ORIGIN, pipedrive_webhook: "PIPEDRIVE_WEBHOOK", pipedrive_reconciliacao: "PIPEDRIVE_SYNC" } as const;
export const DEAL_STATUS = { open: "OPEN", won: "WON", lost: "LOST", deleted: "DELETED" } as const;

/** Old enum value → new one, or null (the phase reports it). */
export const mapped = <M extends Record<string, string>>(map: M, v: string | null | undefined): M[keyof M] | null =>
  v != null && Object.hasOwn(map, v) ? map[v as keyof M] : null;

/**
 * A card title as the criar-card skill writes it: "[tag] Company - Prospect" (optional tag; the
 * company may itself have " - ", so the prospect is after the last one). Null when it has no " - ".
 */
export function cardTitleParts(title: string): { company: string; prospect: string } | null {
  const t = title.replace(/^\s*\[[^\]]*\]\s*/, "").replace(/^[^\p{L}\p{N}]+/u, "");
  const i = t.lastIndexOf(" - ");
  if (i < 0) return null;
  return { company: t.slice(0, i).trim(), prospect: t.slice(i + 3).trim() };
}

export type CardRef = { dealId: number; title: string };

/**
 * The card of a card-less AT (user decision 2026-12-07): the only outbound card whose title has the
 * same company and prospect keys, not yet taken by another AT. Anything else (none, two) → null.
 */
export function cardFor(at: { prospect: string; company: string }, cards: readonly CardRef[], taken: ReadonlySet<number>): number | null {
  const ck = companyNameKey(at.company), pk = personNameKey(at.prospect);
  if (!ck || !pk) return null;
  const hits = cards.filter((c) => {
    const p = cardTitleParts(c.title);
    return !!p && companyNameKey(p.company) === ck && personNameKey(p.prospect) === pk;
  });
  return hits.length === 1 && !taken.has(hits[0].dealId) ? hits[0].dealId : null;
}

/**
 * The AT already registered (old `ats` row) that a card-less contact's AT stands for, so it is not
 * created twice. The skill's row and the contact's `at_marcada_em` name the same person differently
 * (accents, a middle name, a second surname), so: same company key and same first name, and only
 * one such row. Its time may differ (the row was rescheduled since). Anything else → null.
 */
export function existingAtFor(at: { prospect: string; company: string }, rows: readonly { id: string; prospect: string; company: string }[]): string | null {
  const ck = companyNameKey(at.company), first = personNameKey(at.prospect).split(" ")[0];
  if (!ck || !first) return null;
  const hits = rows.filter((r) => companyNameKey(r.company) === ck && personNameKey(r.prospect).split(" ")[0] === first);
  return hits.length === 1 ? hits[0].id : null;
}

/** The old ats.pipedrive_activity_* columns → at_pipedrive_activity rows. */
export function activitiesOf(row: Record<"at" | "tp1" | "tp3" | "tp4", number | null>): { kind: string; activityId: number }[] {
  return (["at", "tp1", "tp3", "tp4"] as const).filter((k) => row[k] != null).map((k) => ({ kind: k, activityId: row[k]! }));
}

/**
 * A card-less AT linked to a card: its time and its log from the card, with the same rules (and
 * refs) as the daily sync, so the sync after cutover writes nothing again. The meeting time comes
 * from the card's AT task when it has one; otherwise `fallback` (the old date at midday).
 */
export function importedAtFromCard(fallback: Date, deal: PdDeal, acts: readonly PdActivity[], cfg: PipedriveConfig): { scheduled: Date; events: PipedriveEvent[] } {
  const task = atTask(acts, null);
  const time = task ? taskTime(task, fallback) : null;
  const scheduled = time ? new Date(time) : fallback;
  return { scheduled, events: eventsFromPipedrive({ status: "SCHEDULED", scheduledCurrent: scheduled, pipedriveStageId: null, savedTaskId: null }, deal, acts, cfg) };
}
