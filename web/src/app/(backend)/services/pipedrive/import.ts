import prisma from "@/backend/services/db";
import { approachForAt } from "@/lib/outbound/ats";
import { todayYmd } from "@/lib/date-only";
import type { PdActivity } from "@/lib/outbound/pipedrive";
import { atFromCard, importableCard, type CardAt } from "@/lib/outbound/pipedrive-import";
import { mirrorConfig, type PdCard } from "@/lib/outbound/pipedrive-mirror";
import { isUniqueViolation } from "@/utils/api/server/apiError";
import { cycleOn, linkAt } from "@/backend/services/ats/shared";
import { chunks, pd, pdAll } from "./client";

// ATs from the outbound cards (lib/outbound/pipedrive-import.ts): lists the NTec pipeline's cards
// changed since org_config.atImportFrom (or only `dealIds`, from the webhook), and creates an AT for
// each new outbound card with an "AT - …" task. Linked to the hunter's approach by name + company
// like the skill was; no match → reconciliation queue. The caller then syncs each new AT's status.

export type ImportResult = { created: number[]; waiting: { deal: number; reason: string }[]; errors: { deal: number; error: string }[] };
// Pipedrive v2 wants RFC 3339 without milliseconds ("2026-12-14T04:25:21Z")
const rfc3339 = (d: Date) => d.toISOString().replace(/\.\d{3}Z$/, "Z");
type DealField = { field_code: string; options?: { id: number; label: string }[] | null };

async function createAt(dealId: number, a: CardAt, timezone: string, now: Date): Promise<boolean> {
  const candidates = a.hunterId
    ? (await prisma.approach.findMany({
        where: { memberId: a.hunterId, status: { not: "DISCARDED" } },
        select: { id: true, memberId: true, cycleId: true, status: true, importedAt: true, contactId: true, contact: { select: { name: true, company: { select: { name: true } } } } },
      })).map((x) => ({
        approachId: x.id, memberId: x.memberId, cycleId: x.cycleId, contactName: x.contact.name, companyName: x.contact.company?.name ?? null,
        contactId: x.contactId, open: x.status !== "DONE", importedAt: x.importedAt,
      }))
    : [];
  const approachId = approachForAt({ prospect: a.prospect, company: a.company }, candidates);
  const cycleId = (await cycleOn(todayYmd(timezone, a.bookedAt))) ?? candidates.find((c) => c.approachId === approachId)?.cycleId ?? null;
  try {
    await prisma.$transaction(async (tx) => {
      const at = await tx.at.create({
        data: {
          type: "DIAGNOSTICO", status: "SCHEDULED", bookedAt: a.bookedAt, scheduledOriginal: a.scheduled, scheduledCurrent: a.scheduled, origin: "PIPEDRIVE_SYNC",
          hunterId: a.hunterId, hunterRaw: a.hunterRaw, cycleId, prospectNameRaw: a.prospect, companyNameRaw: a.company, channelRaw: a.channel,
          pipedriveDealId: dealId, pipedrivePersonId: a.personId, pipedriveOrgId: a.orgId, pipedriveStageId: a.stageId,
        },
        select: { id: true },
      });
      await tx.atEvent.create({ data: { atId: at.id, type: "BOOKED", occurredAt: a.bookedAt, newScheduledFor: a.scheduled, origin: "PIPEDRIVE_SYNC", author: a.hunterRaw } });
      // a task id already on another AT (moved between cards) stays there
      const taken = new Set((await tx.atPipedriveActivity.findMany({ where: { activityId: { in: a.tasks.map((t) => t.activityId) } }, select: { activityId: true } })).map((t) => t.activityId));
      const tasks = a.tasks.filter((t) => !taken.has(t.activityId));
      if (tasks.length) await tx.atPipedriveActivity.createMany({ data: tasks.map((t) => ({ atId: at.id, ...t })) });
      if (approachId) await linkAt(tx, at.id, approachId, now, timezone);
    });
    return true;
  } catch (e) {
    // another run created it meanwhile: the card is the key
    if (isUniqueViolation(e) && (await prisma.at.findUnique({ where: { pipedriveDealId: dealId }, select: { id: true } }))) return false;
    throw e;
  }
}

export async function importNewCards(opts: { dealIds?: number[] } = {}, now = new Date()): Promise<ImportResult> {
  const out: ImportResult = { created: [], waiting: [], errors: [] };
  const org = await prisma.orgConfig.findUnique({ where: { id: 1 }, select: { pipedrivePipelineId: true, pipedriveLabelId: true, pipedriveFieldKeys: true, timezone: true, atImportFrom: true } });
  const cfg = mirrorConfig(org);
  const since = org?.atImportFrom ?? null;
  if (!since || cfg.pipelineId === null) return out;

  const listed = opts.dealIds
    ? (await Promise.all(chunks(opts.dealIds).map((c) => pd<PdCard[]>(`/deals?ids=${c.join(",")}`)))).flat()
    : await pdAll<PdCard>(`/deals?pipeline_id=${cfg.pipelineId}&updated_since=${encodeURIComponent(rfc3339(since))}`);
  const ids = listed.map((d) => d.id);
  const withAt = new Set((await prisma.at.findMany({ where: { pipedriveDealId: { in: ids } }, select: { pipedriveDealId: true } })).map((a) => a.pipedriveDealId!));
  const fresh = listed.filter((d) => importableCard(d, cfg, since, withAt.has(d.id)));
  if (!fresh.length) return out;

  const [fields, members] = await Promise.all([
    pd<DealField[]>("/dealFields?limit=500"),
    prisma.member.findMany({ select: { id: true, login: true, email: true, aliases: true, displayName: true, pipedriveHunterOptionId: true } }),
  ]);
  const hunterOptions = new Map((fields.find((f) => f.field_code === cfg.hunterField)?.options ?? []).map((o) => [o.id, o.label]));
  const timezone = org?.timezone ?? "America/Sao_Paulo";

  // one card at a time: few new cards per run, and Pipedrive's rate limit
  for (const d of fresh) {
    try {
      const acts = await pd<PdActivity[]>(`/activities?deal_id=${d.id}&limit=100`);
      const r = atFromCard(d, acts ?? [], cfg, hunterOptions, members, timezone);
      if ("wait" in r) { out.waiting.push({ deal: d.id, reason: r.wait }); continue; }
      if (await createAt(d.id, r.at, timezone, now)) out.created.push(d.id);
    } catch (e) {
      out.errors.push({ deal: d.id, error: (e as Error).message });
    }
  }
  return out;
}
