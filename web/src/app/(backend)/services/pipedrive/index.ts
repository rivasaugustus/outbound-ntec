import prisma from "@/backend/services/db";
import { isUniqueViolation } from "@/utils/api/server/apiError";
import type { AtStatus } from "@/generated/prisma/enums";
import { atTask, dealFromWebhook, eventsFromPipedrive, pipedriveConfig, webhookEventName, type PdActivity, type PdDeal, type PipedriveConfig } from "@/lib/outbound/pipedrive";
import { remarcacaoReason, skillTasks, webhookWorthIt, type PdNote } from "@/lib/outbound/pipedrive-at";
import { refreshSummary } from "@/backend/services/ats/shared";
import { pd } from "./client";
import { fetchNotes } from "./card";
import { processContext, processDeal } from "./at-sync";
import { syncCards } from "./mirror";

export { syncCards, type MirrorResult } from "./mirror";
export { atSyncStatus, processDeal, reconcileAts, type ProcessResult, type ReconcileResult } from "./at-sync";

// AT status from Pipedrive (A4b): the webhook says a card or task changed, the daily sync goes over
// every AT that can still change; both fetch the current state (API v2) and log what
// `eventsFromPipedrive` returns. Pipedrive is the truth after the AT (DM-06).

export type Origin = "PIPEDRIVE_WEBHOOK" | "PIPEDRIVE_SYNC";
export type AtSyncResult = { deal: number; written: string[]; error?: string; /** a skill reschedule waiting for its Ficha de Remarcação */ waiting?: boolean };

export async function loadConfig(): Promise<{ cfg: PipedriveConfig; timezone: string }> {
  const [stages, org] = await Promise.all([
    prisma.pipedriveStage.findMany({ select: { stageId: true, name: true, sort: true, funnelStage: true } }),
    prisma.orgConfig.findUnique({ where: { id: 1 }, select: { pipedriveFieldKeys: true, timezone: true } }),
  ]);
  return { cfg: pipedriveConfig(stages, org?.pipedriveFieldKeys), timezone: org?.timezone ?? "America/Sao_Paulo" };
}

const atStateSelect = {
  status: true, scheduledCurrent: true, pipedriveStageId: true,
  pipedriveActivities: { select: { kind: true, activityId: true } },
  events: { select: { type: true, pipedriveRef: true, occurredAt: true, createdAt: true } },
} as const;
type AtStateRow = { status: AtStatus; scheduledCurrent: Date; pipedriveStageId: number | null; pipedriveActivities: { kind: string; activityId: number }[] };

const stateOf = (at: AtStateRow) => ({
  status: at.status, scheduledCurrent: at.scheduledCurrent, pipedriveStageId: at.pipedriveStageId,
  savedTaskId: at.pipedriveActivities.find((t) => t.kind === "at")?.activityId ?? null,
});

/** The AT's last booking or reschedule (the Ficha de Remarcação of a newer reschedule comes after it). */
const lastScheduleChange = (events: { type: string; occurredAt: Date; createdAt: Date }[]) =>
  events.filter((e) => e.type === "BOOKED" || e.type === "RESCHEDULED")
    .reduce<Date | null>((m, e) => { const t = Math.max(e.occurredAt.getTime(), e.createdAt.getTime()); return !m || t > m.getTime() ? new Date(t) : m; }, null);

/**
 * Fetches the card and its tasks and logs the missing events of one AT. The AT row is locked while
 * its state and refs are re-read and the events written, so the webhook, the cron, the skill and a
 * reprocess (different origins, so the unique index doesn't cover them) can't log the same change
 * twice: a reschedule to the time the AT already has writes nothing (the new time is the key).
 * Plan 003: a reschedule reads the notes for the skill's Ficha de Remarcação (its Motivo is the
 * reason) and waits for it while the task change is fresh; the skill's tasks of the card point to
 * the newest ones (a reschedule recreates the done ones).
 */
export async function syncAt(atId: string, dealId: number, origin: Origin, cfg: PipedriveConfig, timezone: string, now = new Date()): Promise<AtSyncResult> {
  const [deal, acts] = await Promise.all([pd<PdDeal>(`/deals/${dealId}`), pd<PdActivity[]>(`/activities?deal_id=${dealId}&limit=100`)]);
  const live = acts ?? [];
  // the notes cost API budget: only read them when a reschedule shows up
  const before = await prisma.at.findUnique({ where: { id: atId }, select: atStateSelect });
  const notes: PdNote[] = before && eventsFromPipedrive(stateOf(before), deal, live, cfg, timezone).some((e) => e.type === "RESCHEDULED") ? await fetchNotes(dealId) : [];
  const tasks = skillTasks(live);

  let waiting = false;
  const written = await prisma.$transaction(async (tx) => {
    await tx.$queryRaw`SELECT id FROM "at" WHERE id = ${atId}::uuid FOR UPDATE`;
    const at = await tx.at.findUniqueOrThrow({ where: { id: atId }, select: atStateSelect });
    const known = new Set(at.events.map((e) => e.pipedriveRef).filter(Boolean));
    let events = eventsFromPipedrive(stateOf(at), deal, live, cfg, timezone).filter((e) => !known.has(e.pipedriveRef));

    const re = events.find((e) => e.type === "RESCHEDULED");
    const task = re ? atTask(live, stateOf(at).savedTaskId) : null;
    if (re && task) {
      const r = remarcacaoReason(task, notes, lastScheduleChange(at.events), now);
      if (r.wait) { waiting = true; events = events.filter((e) => e !== re); }
      else if (r.motivo) re.reason = r.motivo;
    }

    // the skill's tasks: each kind points to the newest one on the card
    for (const kind of ["at", "tp1", "tp3", "tp4"] as const) {
      const id = tasks[kind];
      if (!id || at.pipedriveActivities.some((t) => t.kind === kind && t.activityId === id)) continue;
      await tx.atPipedriveActivity.deleteMany({ where: { OR: [{ atId, kind }, { activityId: id }] } });
      await tx.atPipedriveActivity.create({ data: { atId, kind, activityId: id } });
    }

    if (!events.length) return [];
    await tx.atEvent.createMany({ data: events.map((e) => ({ ...e, atId, origin })), skipDuplicates: true });
    await refreshSummary(tx, atId);
    return events.map((e) => e.type);
  });
  return waiting ? { deal: dealId, written, waiting: true } : { deal: dealId, written };
}

/** Syncs the AT of a card, if there is one. */
export async function syncDeal(dealId: number, origin: Origin = "PIPEDRIVE_WEBHOOK"): Promise<AtSyncResult | null> {
  const at = await prisma.at.findUnique({ where: { pipedriveDealId: dealId }, select: { id: true } });
  if (!at) return null;
  const { cfg, timezone } = await loadConfig();
  return syncAt(at.id, dealId, origin, cfg, timezone);
}

/**
 * Daily sync: every AT with a card that can still change (scheduled, or with the meeting in the last
 * 30 days), one at a time for the API limit, at most `limit` per run. A card with an error doesn't
 * stop the others.
 */
export async function syncAllAts(now = new Date(), limit = 150): Promise<AtSyncResult[]> {
  const { cfg, timezone } = await loadConfig();
  const since = new Date(now.getTime() - 30 * 86_400_000);
  const ats = await prisma.at.findMany({
    where: { pipedriveDealId: { not: null }, OR: [{ status: "SCHEDULED" }, { scheduledCurrent: { gte: since } }] },
    orderBy: { scheduledCurrent: "asc" }, select: { id: true, pipedriveDealId: true }, take: limit,
  });
  const out: AtSyncResult[] = [];
  for (const a of ats) {
    try { out.push(await syncAt(a.id, a.pipedriveDealId!, "PIPEDRIVE_SYNC", cfg, timezone)); }
    catch (e) { out.push({ deal: a.pipedriveDealId!, written: [], error: (e as Error).message }); }
  }
  return out;
}

/**
 * Webhook: stores the raw payload, syncs the card's AT and notes the result in the log row. Answers
 * ok even when the card has no AT or processing fails (Pipedrive disables webhooks that fail often;
 * the daily sync recovers).
 */
export async function receiveWebhook(body: unknown, now = new Date()): Promise<{ deal: number | null; ok: boolean }> {
  const deal = dealFromWebhook(body);
  const log = await prisma.pipedriveWebhookLog.create({ data: { event: webhookEventName(body), objectId: deal, payload: (body ?? {}) as object }, select: { id: true } });
  let error: string | null = null;
  try {
    if (deal) {
      // plan 003: a card the platform follows (AT or sync row) is always processed; another card only
      // when the payload can start an outbound NTec AT (other units' cards cost no API call)
      const ctx = await processContext();
      const known = (await prisma.at.findUnique({ where: { pipedriveDealId: deal }, select: { id: true } }))
        ?? (await prisma.pipedriveAtSync.findUnique({ where: { dealId: deal }, select: { dealId: true } }));
      if (known || (ctx.atCfg.autoSince && webhookWorthIt(body, ctx.atCfg))) {
        const r = await processDeal(deal, "PIPEDRIVE_WEBHOOK", ctx, now);
        if (r.state === "ERROR") error = r.reason ?? "erro";
      }
    }
  } catch (e) {
    error = isUniqueViolation(e) ? null : (e as Error).message;
    if (error) console.error("[pipedrive/webhook]", error);
  }
  // the card's copy for the dashboards: a failure here doesn't change the answer (the cron recovers)
  if (deal) {
    try {
      const r = await syncCards({ dealIds: [deal] }, now);
      if (r.errors.length) console.error("[pipedrive/webhook] card copy", r.errors);
    } catch (e) {
      console.error("[pipedrive/webhook] card copy", (e as Error).message);
    }
  }
  await prisma.pipedriveWebhookLog.update({ where: { id: log.id }, data: { processedAt: now, error } });
  return { deal, ok: !error };
}

/** Webhook payloads older than 90 days are purged by the daily cron. */
export async function purgeWebhookLog(now = new Date(), days = 90) {
  const { count } = await prisma.pipedriveWebhookLog.deleteMany({ where: { receivedAt: { lt: new Date(now.getTime() - days * 86_400_000) } } });
  return count;
}
