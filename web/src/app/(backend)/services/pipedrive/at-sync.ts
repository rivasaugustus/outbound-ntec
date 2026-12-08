import prisma from "@/backend/services/db";
import { isUniqueViolation } from "@/utils/api/server/apiError";
import { gravarMarcacao } from "@/backend/services/ats/skill";
import { isoFromPipedrive, type PipedriveConfig } from "@/lib/outbound/pipedrive";
import { atEligibility, fichaNote, marcarDoCard, parseFicha, mensagemDoCanal, type AtSyncConfig, type CnCandidate, type PdAtDeal } from "@/lib/outbound/pipedrive-at";
import type { AtSyncState } from "@/generated/prisma/enums";
import { cnCandidates, fetchCard, fetchDeal, fetchNotes, fieldOptions, hunterCandidates, loadAtConfig, type FieldOptions } from "./card";
import { hunterMember, type MirrorMember } from "@/lib/outbound/pipedrive-mirror";
import { pdAll } from "./client";
import { loadConfig, syncAt, type Origin } from "./index";

// processDeal (plan 003): the single idempotent function every entry point calls (webhook, daily
// cron, "Reprocessar card"). A card with an AT: status, reschedule and tasks (syncAt). A card without
// one: if it is a new outbound NTec AT, the `marcar` built from the card is written by the same code
// as the skill's (one AT per card), else it stays pending with the reason. Read-only towards Pipedrive.

export type ProcessResult = { deal: number; state: AtSyncState | "SKIPPED"; reason?: string | null; issues?: string[]; written?: string[] };

/** Shared per run (cron reads the config and field options once for every card). */
export type ProcessContext = { atCfg: AtSyncConfig; statusCfg: PipedriveConfig; timezone: string; options: FieldOptions | null; cns: CnCandidate[]; hunters: MirrorMember[] };

export async function processContext(): Promise<ProcessContext> {
  const [atCfg, { cfg: statusCfg, timezone }, cns, hunters] = await Promise.all([loadAtConfig(), loadConfig(), cnCandidates(), hunterCandidates()]);
  return { atCfg, statusCfg, timezone, options: null, cns, hunters };
}

const optionsOf = async (ctx: ProcessContext) => (ctx.options ??= await fieldOptions(ctx.atCfg));

async function saveState(dealId: number, state: AtSyncState, data: { reason?: string | null; issues?: string[]; atId?: string | null }, now: Date) {
  const row = { state, reason: data.reason ?? null, lastTriedAt: now, ...(data.issues && { issues: data.issues }), ...(data.atId !== undefined && { atId: data.atId }) };
  const write = () => prisma.pipedriveAtSync.upsert({ where: { dealId }, create: { dealId, ...row, attempts: 1 }, update: { ...row, attempts: { increment: 1 } } });
  try { await write(); } catch (e) { if (isUniqueViolation(e)) await write(); else throw e; } // two deliveries at once
}

/** Fills the ficha fields an AT registered without a ficha still has empty (never overwrites). */
async function fillFicha(atId: string, dealId: number) {
  const at = await prisma.at.findUnique({ where: { id: atId }, select: { fichaRaw: true, origin: true, prospectingReason: true, linkedinRaw: true, fichaMessage: true, jobTitleRaw: true } });
  if (!at || at.fichaRaw || (at.origin !== "PIPEDRIVE_WEBHOOK" && at.origin !== "PIPEDRIVE_SYNC")) return false;
  const note = fichaNote(await fetchNotes(dealId));
  if (!note) return false;
  const f = parseFicha(note.text);
  await prisma.at.update({
    where: { id: atId },
    data: {
      fichaRaw: note.text, prospectingReason: at.prospectingReason ?? f.motivo, linkedinRaw: at.linkedinRaw ?? f.linkedin,
      fichaMessage: at.fichaMessage ?? mensagemDoCanal(f.canalContato), jobTitleRaw: at.jobTitleRaw ?? f.cargo,
    },
  });
  return true;
}

async function processKnownAt(atId: string, dealId: number, origin: Origin, ctx: ProcessContext, now: Date): Promise<ProcessResult> {
  const r = await syncAt(atId, dealId, origin, ctx.statusCfg, ctx.timezone, now);
  const filled = await fillFicha(atId, dealId);
  const row = await prisma.pipedriveAtSync.findUnique({ where: { dealId }, select: { issues: true } });
  if (row) {
    const issues = filled ? row.issues.filter((i) => !i.startsWith("sem ficha")) : row.issues;
    await saveState(dealId, "REGISTERED", { reason: r.waiting ? "remarcação aguardando a Ficha de Remarcação" : null, issues, atId }, now);
  }
  return { deal: dealId, state: "REGISTERED", reason: r.waiting ? "remarcação aguardando a Ficha de Remarcação" : null, written: r.written };
}

/**
 * Processes one card. Safe to call any number of times, from any entry point, in any order: the
 * card is the AT's key, and a reschedule to the time the AT already has writes nothing.
 */
export async function processDeal(dealId: number, origin: Origin, ctx?: ProcessContext, now = new Date()): Promise<ProcessResult> {
  const c = ctx ?? (await processContext());
  try {
    const at = await prisma.at.findUnique({ where: { pipedriveDealId: dealId }, select: { id: true } });
    if (at) return await processKnownAt(at.id, dealId, origin, c, now);

    const deal = await fetchDeal(dealId);
    const ok = atEligibility(deal, c.atCfg);
    if (!ok.ok) {
      // only cards the platform was already following get a row; other units' cards leave no trace
      const row = await prisma.pipedriveAtSync.findUnique({ where: { dealId }, select: { state: true } });
      if (row && row.state !== "REGISTERED") await saveState(dealId, "IGNORED", { reason: ok.reason }, now);
      return { deal: dealId, state: row ? "IGNORED" : "SKIPPED", reason: ok.reason };
    }

    const card = await fetchCard(deal, await optionsOf(c), c.cns);
    const built = marcarDoCard(card, c.atCfg);
    if (built.kind === "pending") {
      await saveState(dealId, "PENDING", { reason: built.reason }, now);
      return { deal: dealId, state: "PENDING", reason: built.reason };
    }
    const added = isoFromPipedrive(deal.add_time);
    const bookedAt = added && Date.parse(added) < now.getTime() ? new Date(added) : now;
    // the hunter like the card copy: the option id saved on the member first, then the label
    const hunterId = built.hunterOptionId === null ? null : hunterMember(built.hunterOptionId, built.pedido.hunter, c.hunters);
    const answer = await gravarMarcacao(built.pedido, { bookedAt, origin, cnId: built.cnId, hunterId });
    const issues = [...built.issues];
    if (answer.corpo["hunter_com_conta"] === false && built.pedido.hunter) issues.push(`hunter ${built.pedido.hunter} sem pessoa na plataforma (AT na fila de Conciliação)`);
    const saved = await prisma.at.findUnique({ where: { pipedriveDealId: dealId }, select: { id: true } });
    await saveState(dealId, "REGISTERED", { reason: null, issues, atId: saved?.id ?? null }, now);
    return { deal: dealId, state: "REGISTERED", issues };
  } catch (e) {
    const reason = (e as Error).message;
    console.error("[pipedrive/processDeal]", dealId, reason);
    try { await saveState(dealId, "ERROR", { reason }, now); } catch { /* the log above is enough */ }
    return { deal: dealId, state: "ERROR", reason };
  }
}

// ---------------------------------------------------------------------------------------------
// Reconciliation (daily cron and "Rodar agora"): open cards at the AT stage changed since the last
// run, plus every card still pending or with an error. Catches lost webhooks and hand-made cards.

export type ReconcileResult = { enabled: boolean; processed: number; registered: number; pending: number; errors: number; remaining: number };

/** Runs `fn` on every item, `n` at a time (Pipedrive's burst limit). */
async function inBatches<T>(items: readonly T[], n: number, fn: (t: T) => Promise<void>) {
  let next = 0;
  await Promise.all(Array.from({ length: Math.min(n, items.length) }, async () => { while (next < items.length) await fn(items[next++]); }));
}

export async function reconcileAts(kind: "cron" | "manual", now = new Date(), limit = 60): Promise<ReconcileResult> {
  const ctx = await processContext();
  const empty = { processed: 0, registered: 0, pending: 0, errors: 0, remaining: 0 };
  if (!ctx.atCfg.autoSince || ctx.atCfg.pipelineId === null) return { enabled: false, ...empty };
  const run = await prisma.pipedriveSyncRun.create({ data: { kind, startedAt: now }, select: { id: true } });
  try {
    const last = await prisma.pipedriveSyncRun.findFirst({ where: { finishedAt: { not: null }, error: null, id: { not: run.id } }, orderBy: { startedAt: "desc" }, select: { startedAt: true } });
    // an hour of overlap with the previous run; the first run looks back to autoSince
    const since = last ? new Date(last.startedAt.getTime() - 3_600_000) : new Date(`${ctx.atCfg.autoSince}T00:00:00-03:00`);
    const listed = await pdAll<PdAtDeal>(`/deals?pipeline_id=${ctx.atCfg.pipelineId}&stage_id=${ctx.atCfg.atStageId}&status=open&updated_since=${encodeURIComponent(since.toISOString().replace(/\.\d{3}Z$/, "Z"))}`);
    const fresh = listed.filter((d) => atEligibility(d, ctx.atCfg).ok).map((d) => d.id);
    const open = (await prisma.pipedriveAtSync.findMany({ where: { state: { in: ["PENDING", "ERROR"] } }, orderBy: { lastTriedAt: "asc" }, select: { dealId: true } })).map((r) => r.dealId);
    const withAt = new Set((await prisma.at.findMany({ where: { pipedriveDealId: { in: fresh } }, select: { pipedriveDealId: true } })).map((a) => a.pipedriveDealId!));
    const ids = [...new Set([...open, ...fresh.filter((id) => !withAt.has(id))])];
    const batch = ids.slice(0, limit);
    const out = { ...empty, remaining: ids.length - batch.length };
    await inBatches(batch, 2, async (id) => {
      const r = await processDeal(id, "PIPEDRIVE_SYNC", ctx, now);
      out.processed++;
      if (r.state === "REGISTERED") out.registered++;
      else if (r.state === "PENDING") out.pending++;
      else if (r.state === "ERROR") out.errors++;
    });
    await prisma.pipedriveSyncRun.update({ where: { id: run.id }, data: { finishedAt: new Date(), processed: out.processed, registered: out.registered, pending: out.pending, errors: out.errors } });
    return { enabled: true, ...out };
  } catch (e) {
    await prisma.pipedriveSyncRun.update({ where: { id: run.id }, data: { finishedAt: new Date(), error: (e as Error).message } });
    throw e;
  }
}

/**
 * What leadership sees about the AT sync: whether it is on, the last webhook and run, and every card
 * pending, with an error, ignored after being followed, or registered with a warning (30 days).
 */
export async function atSyncStatus(now = new Date()) {
  const since = new Date(now.getTime() - 30 * 86_400_000);
  const [lastWebhook, lastRun, rows] = await Promise.all([
    prisma.pipedriveWebhookLog.findFirst({ orderBy: { receivedAt: "desc" }, select: { receivedAt: true } }),
    prisma.pipedriveSyncRun.findFirst({ orderBy: { startedAt: "desc" }, select: { kind: true, startedAt: true, finishedAt: true, processed: true, registered: true, pending: true, errors: true, error: true } }),
    prisma.pipedriveAtSync.findMany({
      where: { OR: [{ state: { in: ["PENDING", "ERROR"] } }, { lastTriedAt: { gte: since }, OR: [{ state: "IGNORED" }, { issues: { isEmpty: false } }] }] },
      orderBy: { lastTriedAt: "desc" }, take: 200,
      select: {
        dealId: true, state: true, reason: true, issues: true, attempts: true, firstSeenAt: true, lastTriedAt: true,
        at: { select: { id: true, prospectNameRaw: true, companyNameRaw: true, scheduledCurrent: true, hunterId: true } },
      },
    }),
  ]);
  return {
    autoSince: (await loadAtConfig().catch(() => null))?.autoSince ?? null,
    lastWebhookAt: lastWebhook?.receivedAt ?? null,
    lastRun,
    cards: rows,
  };
}
