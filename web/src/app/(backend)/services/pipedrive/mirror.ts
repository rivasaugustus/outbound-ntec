import prisma from "@/backend/services/db";
import type { PdActivity } from "@/lib/outbound/pipedrive";
import { dealRow, hunterMember, isOutboundCard, mirrorConfig, needsCopy, stagesFromFlow, taskRow, type PdCard, type PdFlow } from "@/lib/outbound/pipedrive-mirror";
import { chunks, pd, pdAll, pdV1All } from "./client";

// Copy of the Pipedrive cards for the dashboards (A4c), port of the old `sincronizarCards`: the
// outbound NTec cards and every card linked to an AT, only the ones that changed since the last copy,
// at most `limit` per call. With `dealIds`, only those cards (webhook). One card's error doesn't stop
// the others; what passes the limit stays for the next call.

export type MirrorResult = { copied: number; remaining: number; errors: { deal: number; error: string }[] };
type DealField = { field_code: string; options?: { id: number; label: string }[] | null };
type Person = { id: number; custom_fields?: Record<string, unknown> | null };

const byIds = async (ids: readonly number[]) => (await Promise.all(chunks(ids).map((c) => pd<PdCard[]>(`/deals?ids=${c.join(",")}`)))).flat();

/** Runs `fn` on every item, `n` at a time (Pipedrive's rate limit). */
async function inBatches<T>(items: readonly T[], n: number, fn: (t: T) => Promise<void>) {
  let next = 0;
  await Promise.all(Array.from({ length: Math.min(n, items.length) }, async () => { while (next < items.length) await fn(items[next++]); }));
}

/**
 * Copied cards whose hunter had no member yet (member created, login or option id set later): resolved
 * again from the saved raw field, with no Pipedrive call. Their tasks follow.
 */
async function resolveHunters(members: Parameters<typeof hunterMember>[2]) {
  const open = await prisma.pdDeal.findMany({
    where: { memberId: null, OR: [{ hunterOptionId: { not: null } }, { hunterRaw: { not: null } }] },
    select: { dealId: true, hunterOptionId: true, hunterRaw: true },
  });
  for (const d of open) {
    const memberId = hunterMember(d.hunterOptionId, d.hunterRaw, members);
    if (!memberId) continue;
    await prisma.$transaction([
      prisma.pdDeal.update({ where: { dealId: d.dealId }, data: { memberId } }),
      prisma.pdTask.updateMany({ where: { dealId: d.dealId }, data: { memberId } }),
    ]);
  }
}

export async function syncCards(opts: { limit?: number; dealIds?: number[] } = {}, now = new Date()): Promise<MirrorResult> {
  const limit = opts.limit ?? 100;
  const org = await prisma.orgConfig.findUnique({ where: { id: 1 }, select: { pipedrivePipelineId: true, pipedriveLabelId: true, pipedriveFieldKeys: true } });
  const cfg = mirrorConfig(org);

  const [listed, fields, copies, ats, members] = await Promise.all([
    opts.dealIds ? byIds(opts.dealIds) : cfg.pipelineId !== null ? pdAll<PdCard>(`/deals?pipeline_id=${cfg.pipelineId}`) : Promise.resolve([]),
    pd<DealField[]>("/dealFields?limit=500"),
    prisma.pdDeal.findMany({ where: opts.dealIds ? { dealId: { in: opts.dealIds } } : undefined, select: { dealId: true, updateTime: true } }),
    prisma.at.findMany({ where: { pipedriveDealId: { not: null } }, select: { pipedriveDealId: true } }),
    prisma.member.findMany({ select: { id: true, login: true, email: true, aliases: true, displayName: true, pipedriveHunterOptionId: true } }),
  ]);
  await resolveHunters(members);
  const linked = new Set(ats.map((a) => a.pipedriveDealId!));
  // cards linked to an AT that the pipeline list didn't bring (another pipeline, for example)
  const inList = new Set(listed.map((d) => d.id));
  const extra = opts.dealIds ? [] : await byIds([...linked].filter((id) => !inList.has(id)));

  const copied = new Map(copies.map((c) => [c.dealId, c]));
  const pending = [...listed, ...extra].filter((d) => (isOutboundCard(d, cfg) || linked.has(d.id)) && needsCopy(d, copied.get(d.id)));
  const batch = pending.slice(0, limit);

  const optionsOf = (code: string | null) => new Map((fields.find((f) => f.field_code === code)?.options ?? []).map((o) => [o.id, o.label]));
  const options = { hunter: optionsOf(cfg.hunterField), channel: optionsOf(cfg.entryChannelField), size: optionsOf(cfg.companySizeField) };

  // the job title of each card's person, 100 per call
  const jobTitle = new Map<number, string>();
  const people = [...new Set(batch.map((d) => d.person_id).filter((x): x is number => !!x))];
  if (cfg.personJobTitleField) {
    for (const ids of chunks(people)) {
      for (const p of await pd<Person[]>(`/persons?ids=${ids.join(",")}`)) {
        const t = p.custom_fields?.[cfg.personJobTitleField];
        if (typeof t === "string" && t.trim()) jobTitle.set(p.id, t);
      }
    }
  }

  const errors: MirrorResult["errors"] = [];
  let done = 0;
  await inBatches(batch, 4, async (d) => {
    try {
      const [acts, flow] = await Promise.all([pd<PdActivity[]>(`/activities?deal_id=${d.id}&limit=500`), pdV1All<PdFlow>(`/deals/${d.id}/flow`)]);
      const row = dealRow(d, cfg, options, members, d.person_id ? jobTitle.get(d.person_id) ?? null : null, now);
      const stages = stagesFromFlow(d, flow).map((s) => ({ ...s, dealId: d.id }));
      const tasks = (acts ?? []).map((a) => taskRow(a, d.id, row.memberId)).filter((t): t is NonNullable<typeof t> => t !== null);
      await prisma.$transaction(async (tx) => {
        await tx.pdDeal.upsert({ where: { dealId: d.id }, create: row, update: row });
        await tx.pdDealStage.deleteMany({ where: { dealId: d.id } });
        // a task moved from another card keeps its id: replace it wherever it was
        await tx.pdTask.deleteMany({ where: { OR: [{ dealId: d.id }, { activityId: { in: tasks.map((t) => t.activityId) } }] } });
        if (stages.length) await tx.pdDealStage.createMany({ data: stages });
        if (tasks.length) await tx.pdTask.createMany({ data: tasks });
      });
      done++;
    } catch (e) {
      errors.push({ deal: d.id, error: (e as Error).message });
    }
  });
  return { copied: done, remaining: pending.length - batch.length, errors };
}
