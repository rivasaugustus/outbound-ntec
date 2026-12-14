import prisma from "@/backend/services/db";
import { isUniqueViolation } from "@/utils/api/server/apiError";
import { dealFromWebhook, eventsFromPipedrive, pipedriveConfig, webhookEventName, type PdActivity, type PdDeal, type PipedriveConfig } from "@/lib/outbound/pipedrive";
import { refreshSummary } from "@/backend/services/ats/shared";
import { pd } from "./client";
import { syncCards } from "./mirror";
import { fillMissingCn, importNewCards, type ImportResult } from "./import";

export { syncCards, type MirrorResult } from "./mirror";
export type { ImportResult } from "./import";

// AT status from Pipedrive (A4b): the webhook says a card or task changed, the daily sync goes over
// every AT that can still change; both fetch the current state (API v2) and log what
// `eventsFromPipedrive` returns. Pipedrive is the truth after the AT (DM-06).

type Origin = "PIPEDRIVE_WEBHOOK" | "PIPEDRIVE_SYNC";
export type AtSyncResult = { deal: number; written: string[]; error?: string };

async function loadConfig(): Promise<{ cfg: PipedriveConfig; timezone: string }> {
  const [stages, org] = await Promise.all([
    prisma.pipedriveStage.findMany({ select: { stageId: true, name: true, sort: true, funnelStage: true } }),
    prisma.orgConfig.findUnique({ where: { id: 1 }, select: { pipedriveFieldKeys: true, timezone: true } }),
  ]);
  return { cfg: pipedriveConfig(stages, org?.pipedriveFieldKeys), timezone: org?.timezone ?? "America/Sao_Paulo" };
}

/**
 * Fetches the card and its tasks and logs the missing events of one AT. The AT row is locked while
 * its state and refs are re-read and the events written, so the webhook and the sync (different
 * origins, so the unique index doesn't cover them) can't log the same change twice.
 */
async function syncAt(atId: string, dealId: number, origin: Origin, cfg: PipedriveConfig, timezone: string): Promise<AtSyncResult> {
  const [deal, acts] = await Promise.all([pd<PdDeal>(`/deals/${dealId}`), pd<PdActivity[]>(`/activities?deal_id=${dealId}&limit=100`)]);
  const written = await prisma.$transaction(async (tx) => {
    await tx.$queryRaw`SELECT id FROM "at" WHERE id = ${atId}::uuid FOR UPDATE`;
    const at = await tx.at.findUniqueOrThrow({
      where: { id: atId },
      select: { status: true, scheduledCurrent: true, pipedriveStageId: true, pipedriveActivities: { where: { kind: "at" }, select: { activityId: true } }, events: { where: { pipedriveRef: { not: null } }, select: { pipedriveRef: true } } },
    });
    const known = new Set(at.events.map((e) => e.pipedriveRef));
    const events = eventsFromPipedrive(
      { status: at.status, scheduledCurrent: at.scheduledCurrent, pipedriveStageId: at.pipedriveStageId, savedTaskId: at.pipedriveActivities[0]?.activityId ?? null },
      deal, acts ?? [], cfg, timezone,
    ).filter((e) => !known.has(e.pipedriveRef));
    if (!events.length) return [];
    await tx.atEvent.createMany({ data: events.map((e) => ({ ...e, atId, origin })), skipDuplicates: true });
    await refreshSummary(tx, atId);
    return events.map((e) => e.type);
  });
  return { deal: dealId, written };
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
 * stop the others. `dueOnly` (the 15-min run): only scheduled ATs whose meeting is due.
 */
export async function syncAllAts(now = new Date(), limit = 150, opts: { dueOnly?: boolean } = {}): Promise<AtSyncResult[]> {
  const { cfg, timezone } = await loadConfig();
  const since = new Date(now.getTime() - 30 * 86_400_000);
  // every 15 min only the ATs still scheduled with the meeting in the last 30 days or the next 24 h
  // (outcome pending, last-minute reschedules): a few Pipedrive calls per run instead of ~300
  const where = opts.dueOnly
    ? { pipedriveDealId: { not: null }, status: "SCHEDULED" as const, scheduledCurrent: { gte: since, lte: new Date(now.getTime() + 86_400_000) } }
    : { pipedriveDealId: { not: null }, OR: [{ status: "SCHEDULED" as const }, { scheduledCurrent: { gte: since } }] };
  const ats = await prisma.at.findMany({
    where,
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
    // a card without an AT may be a new outbound card: import it now instead of in the next run
    if (deal && !(await syncDeal(deal, "PIPEDRIVE_WEBHOOK"))) await importCards({ dealIds: [deal] }, now);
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

/**
 * New outbound cards → ATs (every 15 min, the webhook and "Sincronizar agora"), then each new AT's
 * status from its card and the card's copy for the dashboards. A failure after the AT exists only
 * delays the status: the next sync gets it.
 */
export async function importCards(opts: { dealIds?: number[] } = {}, now = new Date()): Promise<ImportResult & { cnPreenchidos?: number }> {
  const r: ImportResult & { cnPreenchidos?: number } = await importNewCards(opts, now);
  for (const deal of r.created) {
    try { await syncDeal(deal, "PIPEDRIVE_SYNC"); } catch (e) { r.errors.push({ deal, error: (e as Error).message }); }
  }
  if (r.created.length && !opts.dealIds) {
    try { await syncCards({ dealIds: r.created }, now); } catch (e) { console.error("[pipedrive/import] card copy", (e as Error).message); }
  }
  // CN from the card owner for ATs that came in without one (a failure only delays it to the next run)
  try { r.cnPreenchidos = await fillMissingCn(opts); } catch (e) { console.error("[pipedrive/import] CN", (e as Error).message); }
  return r;
}

/** Webhook payloads older than 90 days are purged by the daily cron. */
export async function purgeWebhookLog(now = new Date(), days = 90) {
  const { count } = await prisma.pipedriveWebhookLog.deleteMany({ where: { receivedAt: { lt: new Date(now.getTime() - days * 86_400_000) } } });
  return count;
}
