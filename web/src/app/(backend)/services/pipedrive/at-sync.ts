import prisma from "@/backend/services/db";
import { isUniqueViolation } from "@/utils/api/server/apiError";
import { gravarMarcacao } from "@/backend/services/ats/skill";
import { isoFromPipedrive, type PipedriveConfig } from "@/lib/outbound/pipedrive";
import { atEligibility, fichaNote, marcarDoCard, parseFicha, mensagemDoCanal, type AtSyncConfig, type CnCandidate } from "@/lib/outbound/pipedrive-at";
import type { AtSyncState } from "@/generated/prisma/enums";
import { cnCandidates, fetchCard, fetchDeal, fetchNotes, fieldOptions, loadAtConfig, type FieldOptions } from "./card";
import { loadConfig, syncAt, type Origin } from "./index";

// processDeal (plan 003): the single idempotent function every entry point calls (webhook, daily
// cron, "Reprocessar card"). A card with an AT: status, reschedule and tasks (syncAt). A card without
// one: if it is a new outbound NTec AT, the `marcar` built from the card is written by the same code
// as the skill's (one AT per card), else it stays pending with the reason. Read-only towards Pipedrive.

export type ProcessResult = { deal: number; state: AtSyncState | "SKIPPED"; reason?: string | null; issues?: string[]; written?: string[] };

/** Shared per run (cron reads the config and field options once for every card). */
export type ProcessContext = { atCfg: AtSyncConfig; statusCfg: PipedriveConfig; timezone: string; options: FieldOptions | null; cns: CnCandidate[] };

export async function processContext(): Promise<ProcessContext> {
  const [atCfg, { cfg: statusCfg, timezone }, cns] = await Promise.all([loadAtConfig(), loadConfig(), cnCandidates()]);
  return { atCfg, statusCfg, timezone, options: null, cns };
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
    const answer = await gravarMarcacao(built.pedido, { bookedAt, origin, cnId: built.cnId });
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
