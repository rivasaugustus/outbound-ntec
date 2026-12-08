import { randomUUID } from "node:crypto";
import { chunked, type Source, type Target } from "../lib/db";
import type { Report } from "../lib/report";
import type { People } from "./people";
import { localYmd } from "../lib/transforms";
import { middayAt } from "../lib/prospection";
import { activitiesOf, AT_ORIGIN, AT_STATUS, AT_TYPE, cardFor, DEAL_STATUS, existingAtFor, EVENT_ORIGIN, EVENT_TYPE, importedAtFromCard, mapped, type CardRef } from "../lib/ats";
import { summaryOf, type AtLogEvent } from "../../../src/lib/outbound/ats";
import { atTask, pipedriveConfig, type PdActivity, type PdDeal } from "../../../src/lib/outbound/pipedrive";
import type { Prisma } from "../../../src/generated/prisma/client";

// Phase 5 (mapping.md "ATs" and "Espelho do Pipedrive"): the Pipedrive mirror (pd_cards, etapas,
// tasks, the webhook log of the last 90 days); ats + at_eventos → at + at_event (same ids) +
// at_pipedrive_activity; and an IMPORT AT for each contact with at_marcada_em and no ats row (user
// decision 2026-12-07): it counts on its registration day, belongs to the approach's hunter and
// cycle, and takes the card whose title has exactly its company and prospect, with its status from
// the card by the A4b rules. Approach statuses are not touched (C2b already set them).

type OldDeal = {
  deal_id: number; titulo: string; pipeline_id: number | null; stage_id: number | null; status: string; valor: string | null; moeda: string | null; lost_reason: string | null;
  add_time: Date | null; update_time: Date | null; stage_change_time: Date | null; won_time: Date | null; lost_time: Date | null; hunter_login: string | null; canal_entrada: string | null;
  porte: string | null; person_id: number | null; org_id: number | null; cargo: string | null; etiquetas: number[] | null; outbound: boolean; sincronizado_em: Date;
};
type OldTask = { activity_id: number; deal_id: number; assunto: string; tipo: string | null; due_date: string | null; done: boolean; marked_as_done_time: Date | null; add_time: Date | null; hunter_login: string | null };
type OldAt = {
  id: string; tipo: string; user_id: string | null; hunter_login: string | null; cn_login: string | null; contact_id: string | null; canal: string | null; empresa: string | null;
  prospect: string | null; cargo: string | null; linkedin: string | null; motivo_prospeccao: string | null; ficha_original: string | null; mensagem_ficha: string | null;
  agendada_original: Date; agendada_atual: Date; status: string; status_em: Date | null; pipedrive_deal_id: number | null; pipedrive_person_id: number | null;
  pipedrive_org_id: number | null; pipedrive_stage_id: number | null; act_at: number | null; act_tp1: number | null; act_tp3: number | null; act_tp4: number | null;
  origem: string; registrada_em: Date; created_at: Date; updated_at: Date;
};
type OldEvent = {
  id: string; at_id: string; evento: string; ocorrido_em: Date; horario_anterior: Date | null; horario_novo: Date | null; motivo: string | null;
  pipedrive_stage_id: number | null; origem: string; pipedrive_ref: string | null; autor: string | null; created_at: Date;
};
type CardlessContact = { id: string; at_marcada_em: string; at_registrado_em: Date | null; company: string | null };

const iso = (d: Date | null) => d?.toISOString() ?? null;
const dealOf = (d: OldDeal): PdDeal => ({
  id: d.deal_id, stage_id: d.stage_id ?? 0, status: d.status, lost_reason: d.lost_reason,
  update_time: iso(d.update_time), stage_change_time: iso(d.stage_change_time), lost_time: iso(d.lost_time),
});
const activityOf = (t: OldTask): PdActivity => ({
  id: t.activity_id, subject: t.assunto, type: t.tipo, due_date: t.due_date, done: t.done, add_time: iso(t.add_time), marked_as_done_time: iso(t.marked_as_done_time),
});

/** status, statusAt and stage of an AT from its log, like refreshSummary (services/ats/shared.ts). */
function summaryRow(events: AtLogEvent[]) {
  const s = summaryOf(events);
  const last = events.filter((e) => e.type !== "PIPEDRIVE_STAGE").sort((a, b) => b.occurredAt.getTime() - a.occurredAt.getTime())[0];
  return { status: s.status, scheduledCurrent: s.scheduledCurrent, statusAt: s.status === "SCHEDULED" ? null : last?.occurredAt ?? null, pipedriveStageId: s.pipedriveStageId };
}

export async function loadAts(src: Source, db: Target, report: Report, people: People) {
  const member = (login: string | null) => (login ? people.byLogin.get(login.toLowerCase()) ?? null : null);

  // ── Pipedrive mirror ───────────────────────────────────────────────────────
  const deals = await src.rows<OldDeal>(`SELECT deal_id::int AS deal_id, titulo, pipeline_id, stage_id, status, valor::text, moeda, lost_reason, add_time, update_time,
    stage_change_time, won_time, lost_time, hunter_login, canal_entrada, porte, person_id::int AS person_id, org_id::int AS org_id, cargo, etiquetas, outbound, sincronizado_em
    FROM public.pd_cards`);
  const dealRows: Prisma.PdDealCreateManyInput[] = [];
  for (const d of deals) {
    const status = mapped(DEAL_STATUS, d.status);
    if (!status) { report.warn("Card com status desconhecido (carregado como OPEN)", `${d.deal_id}: ${d.status}`); }
    const memberId = member(d.hunter_login);
    if (d.hunter_login && !memberId) report.warn("Card com hunter sem membro (fica com hunterRaw)", `${d.deal_id}: ${d.hunter_login}`);
    dealRows.push({
      dealId: d.deal_id, title: d.titulo, status: status ?? "OPEN", pipelineId: d.pipeline_id, stageId: d.stage_id, orgId: d.org_id, personId: d.person_id,
      memberId, hunterRaw: d.hunter_login, isOutbound: d.outbound, entryChannel: d.canal_entrada, jobTitle: d.cargo, companySize: d.porte,
      labels: d.etiquetas ?? [], value: d.valor, currency: d.moeda, lostReason: d.lost_reason, addTime: d.add_time, stageChangeTime: d.stage_change_time,
      wonTime: d.won_time, lostTime: d.lost_time, updateTime: d.update_time, syncedAt: d.sincronizado_em,
    });
  }
  await chunked(dealRows, (data) => db.pdDeal.createMany({ data }));
  const stages = await src.rows<{ deal_id: number; stage_id: number; entrou_em: Date; saiu_em: Date | null }>(
    `SELECT deal_id::int AS deal_id, stage_id, entrou_em, saiu_em FROM public.pd_card_etapas WHERE deal_id IN (SELECT deal_id FROM public.pd_cards)`);
  await chunked(stages.map((s) => ({ dealId: s.deal_id, stageId: s.stage_id, enteredAt: s.entrou_em, leftAt: s.saiu_em })), (data) => db.pdDealStage.createMany({ data }));
  const tasks = await src.rows<OldTask>(`SELECT activity_id::int AS activity_id, deal_id::int AS deal_id, assunto, tipo, due_date::text, done, marked_as_done_time, add_time, hunter_login FROM public.pd_tasks`);
  await chunked(tasks.map((t) => ({
    activityId: t.activity_id, dealId: t.deal_id, memberId: member(t.hunter_login), subject: t.assunto, type: t.tipo,
    dueDate: t.due_date ? new Date(`${t.due_date}T00:00:00Z`) : null, done: t.done, addTime: t.add_time, markedAsDoneTime: t.marked_as_done_time,
  })), (data) => db.pdTask.createMany({ data }));
  const hooks = await src.rows<{ id: bigint; evento: string | null; objeto_id: number | null; payload: Prisma.InputJsonValue; recebido_em: Date; processado_em: Date | null; erro: string | null }>(
    `SELECT id, evento, objeto_id::int AS objeto_id, payload, recebido_em, processado_em, erro FROM public.pipedrive_webhook_log WHERE recebido_em >= now() - interval '90 days'`);
  await chunked(hooks.map((h) => ({ id: h.id, event: h.evento, objectId: h.objeto_id, payload: h.payload, receivedAt: h.recebido_em, processedAt: h.processado_em, error: h.erro })),
    (data) => db.pipedriveWebhookLog.createMany({ data }), 500);
  await db.$executeRawUnsafe(`SELECT setval(pg_get_serial_sequence('pipedrive_webhook_log', 'id'), GREATEST((SELECT max(id) FROM pipedrive_webhook_log), 1))`);
  report.count("Cards (pd_deal)", dealRows.length);
  report.count("Etapas de card", stages.length);
  report.count("Tasks do Pipedrive", tasks.length);
  report.count("Webhooks (últimos 90 dias)", hooks.length);

  // ── old ATs ────────────────────────────────────────────────────────────────
  const approaches = new Map((await db.approach.findMany({ select: { id: true, contactId: true, memberId: true, cycleId: true } })).map((a) => [a.id, a]));
  const cycles = await db.cycle.findMany({ select: { id: true, startsOn: true, endsOn: true } });
  const cycleAt = (d: Date) => {
    const day = localYmd(d);
    return cycles.find((c) => c.startsOn.toISOString().slice(0, 10) <= day && (!c.endsOn || c.endsOn.toISOString().slice(0, 10) >= day))?.id ?? null;
  };
  const oldAts = await src.rows<OldAt>(`SELECT id::text, tipo, user_id::text, hunter_login, cn_login, contact_id::text, canal, empresa, prospect, cargo, linkedin, motivo_prospeccao,
    ficha_original, mensagem_ficha, agendada_original, agendada_atual, status, status_em, pipedrive_deal_id::int AS pipedrive_deal_id, pipedrive_person_id::int AS pipedrive_person_id,
    pipedrive_org_id::int AS pipedrive_org_id, pipedrive_stage_id, pipedrive_activity_at_id::int AS act_at, pipedrive_activity_tp1_id::int AS act_tp1,
    pipedrive_activity_tp3_id::int AS act_tp3, pipedrive_activity_tp4_id::int AS act_tp4, origem, registrada_em, created_at, updated_at FROM public.ats`);
  const oldEvents = await src.rows<OldEvent>(`SELECT id::text, at_id::text, evento, ocorrido_em, horario_anterior, horario_novo, motivo, pipedrive_stage_id, origem, pipedrive_ref,
    autor::text, created_at FROM public.at_eventos`);
  const eventsOf = new Map<string, OldEvent[]>();
  for (const e of oldEvents) eventsOf.set(e.at_id, [...(eventsOf.get(e.at_id) ?? []), e]);

  const atRows: Prisma.AtCreateManyInput[] = [];
  const eventRows: Prisma.AtEventCreateManyInput[] = [];
  const activityRows: Prisma.AtPipedriveActivityCreateManyInput[] = [];
  const takenDeals = new Set<number>();
  const takenActivities = new Set<number>();
  let statusDiffs = 0;
  for (const a of oldAts) {
    const hunterId = (a.user_id && people.ids.has(a.user_id) ? a.user_id : null) ?? member(a.hunter_login);
    const appr = a.contact_id ? approaches.get(a.contact_id) : undefined;
    if (a.contact_id && !appr) report.warn("AT com contato que não virou abordagem (vai para a fila)", `${a.id}`);
    if (!hunterId) report.warn("AT sem hunter resolvido (fila de conciliação)", `${a.id}: ${a.hunter_login ?? "-"}`);
    const events: Prisma.AtEventCreateManyInput[] = (eventsOf.get(a.id) ?? []).map((e) => {
      const type = mapped(EVENT_TYPE, e.evento), origin = mapped(EVENT_ORIGIN, e.origem);
      if (!type || !origin) throw new Error(`at_eventos ${e.id}: evento/origem desconhecido (${e.evento}/${e.origem})`);
      return {
        id: e.id, atId: a.id, type, occurredAt: e.ocorrido_em, previousScheduledFor: e.horario_anterior, newScheduledFor: e.horario_novo, reason: e.motivo,
        author: e.autor, origin, pipedriveRef: e.pipedrive_ref, pipedriveStageId: e.pipedrive_stage_id, createdAt: e.created_at,
      };
    });
    const sum = summaryRow(events.map((e) => ({ type: e.type, occurredAt: e.occurredAt as Date, createdAt: e.createdAt as Date, newScheduledFor: (e.newScheduledFor as Date | null) ?? null, pipedriveStageId: e.pipedriveStageId ?? null })));
    const oldStatus = mapped(AT_STATUS, a.status);
    if (oldStatus !== sum.status || (a.pipedrive_stage_id ?? null) !== sum.pipedriveStageId) {
      statusDiffs++;
      report.warn("AT cujo resumo antigo difere do log (vale o log)", `${a.id}: ${a.status}/${a.pipedrive_stage_id ?? "-"} → ${sum.status}/${sum.pipedriveStageId ?? "-"}`);
    }
    const type = mapped(AT_TYPE, a.tipo), origin = mapped(AT_ORIGIN, a.origem);
    if (!type || !origin) throw new Error(`ats ${a.id}: tipo/origem desconhecido (${a.tipo}/${a.origem})`);
    atRows.push({
      id: a.id, type, status: sum.status, bookedAt: a.registrada_em, scheduledOriginal: a.agendada_original, scheduledCurrent: sum.scheduledCurrent ?? a.agendada_atual,
      statusAt: sum.statusAt, hunterId: appr ? appr.memberId : hunterId, cycleId: appr?.cycleId ?? cycleAt(a.registrada_em), cnId: member(a.cn_login),
      approachId: appr?.id ?? null, contactId: appr?.contactId ?? null, prospectNameRaw: a.prospect ?? "", companyNameRaw: a.empresa ?? "", hunterRaw: a.hunter_login,
      cnRaw: a.cn_login, jobTitleRaw: a.cargo, linkedinRaw: a.linkedin, channelRaw: a.canal, prospectingReason: a.motivo_prospeccao, fichaRaw: a.ficha_original,
      fichaMessage: a.mensagem_ficha, origin, pipedriveDealId: a.pipedrive_deal_id, pipedrivePersonId: a.pipedrive_person_id, pipedriveOrgId: a.pipedrive_org_id,
      pipedriveStageId: sum.pipedriveStageId, createdAt: a.created_at, updatedAt: a.updated_at,
    });
    if (appr && hunterId && appr.memberId !== hunterId) report.warn("AT cujo hunter difere do dono da abordagem (vale o dono)", a.id);
    eventRows.push(...events);
    for (const x of activitiesOf({ at: a.act_at, tp1: a.act_tp1, tp3: a.act_tp3, tp4: a.act_tp4 })) { activityRows.push({ atId: a.id, ...x }); takenActivities.add(x.activityId); }
    if (a.pipedrive_deal_id) takenDeals.add(a.pipedrive_deal_id);
  }

  // ── card-less ATs (at_marcada_em without an ats row) → IMPORT ──────────────
  const registered = atRows.map((r) => ({ id: r.id as string, prospect: r.prospectNameRaw, company: r.companyNameRaw }));
  const cfg = pipedriveConfig(
    await db.pipedriveStage.findMany({ select: { stageId: true, name: true, sort: true, funnelStage: true } }),
    (await db.orgConfig.findUnique({ where: { id: 1 }, select: { pipedriveFieldKeys: true } }))?.pipedriveFieldKeys,
  );
  const cards: CardRef[] = deals.filter((d) => d.outbound).map((d) => ({ dealId: d.deal_id, title: d.titulo }));
  const dealById = new Map(deals.map((d) => [d.deal_id, d]));
  const actsOf = new Map<number, PdActivity[]>();
  for (const t of tasks) actsOf.set(t.deal_id, [...(actsOf.get(t.deal_id) ?? []), activityOf(t)]);
  const cardless = await src.rows<CardlessContact>(`SELECT c.id::text, c.at_marcada_em::text, c.at_registrado_em, c.company FROM public.contacts c
    WHERE c.at_marcada_em IS NOT NULL AND NOT EXISTS (SELECT 1 FROM public.ats a WHERE a.contact_id = c.id)`);
  const contacts = new Map((await db.contact.findMany({
    where: { id: { in: cardless.map((c) => approaches.get(c.id)?.contactId).filter((x): x is string => !!x) } },
    select: { id: true, name: true, company: { select: { name: true } } },
  })).map((c) => [c.id, c]));
  let linked = 0, pending = 0;
  for (const c of cardless) {
    const appr = approaches.get(c.id);
    if (!appr) { report.warn("Contato com AT que não virou abordagem (AT não criada)", c.id); continue; }
    const contact = contacts.get(appr.contactId)!;
    const company = contact.company?.name ?? c.company ?? "";
    const sameId = existingAtFor({ prospect: contact.name, company }, registered);
    if (sameId) {
      // Already registered by the skill: link the contact's approach to it instead of a second AT.
      const row = atRows.find((r) => r.id === sameId)!;
      if (!row.approachId) Object.assign(row, { approachId: appr.id, contactId: appr.contactId, hunterId: appr.memberId, cycleId: appr.cycleId ?? row.cycleId });
      report.warn("AT do contato já registrada (não duplicada)", `${contact.name} · ${company} · ${c.at_marcada_em} → ${row.prospectNameRaw} (${row.pipedriveDealId ?? "sem card"})`);
      continue;
    }
    const id = randomUUID();
    const bookedAt = c.at_registrado_em ?? middayAt(c.at_marcada_em);
    const original = middayAt(c.at_marcada_em);
    const dealId = cardFor({ prospect: contact.name, company }, cards, takenDeals);
    const deal = dealId ? dealById.get(dealId)! : null;
    const fromCard = deal ? importedAtFromCard(original, dealOf(deal), actsOf.get(deal.deal_id) ?? [], cfg) : null;
    const scheduled = fromCard?.scheduled ?? original;
    const events: Prisma.AtEventCreateManyInput[] = [
      { atId: id, type: "BOOKED", occurredAt: bookedAt, newScheduledFor: scheduled, reason: "Importada do app antigo (at_marcada_em)", origin: "IMPORT", createdAt: bookedAt },
      ...(fromCard?.events ?? []).map((e) => ({ ...e, atId: id, origin: "PIPEDRIVE_SYNC" as const })),
    ];
    const sum = summaryRow(events.map((e) => ({ type: e.type, occurredAt: e.occurredAt as Date, createdAt: (e.createdAt as Date | undefined) ?? new Date(), newScheduledFor: (e.newScheduledFor as Date | null | undefined) ?? null, pipedriveStageId: e.pipedriveStageId ?? null })));
    atRows.push({
      id, type: "DIAGNOSTICO", status: sum.status, bookedAt, scheduledOriginal: original, scheduledCurrent: sum.scheduledCurrent ?? scheduled, statusAt: sum.statusAt,
      hunterId: appr.memberId, cycleId: appr.cycleId, approachId: appr.id, contactId: appr.contactId, prospectNameRaw: contact.name, companyNameRaw: company,
      origin: "IMPORT", pipedriveDealId: deal?.deal_id ?? null, pipedrivePersonId: deal?.person_id ?? null, pipedriveOrgId: deal?.org_id ?? null, pipedriveStageId: sum.pipedriveStageId,
    });
    eventRows.push(...events);
    if (deal) {
      takenDeals.add(deal.deal_id);
      linked++;
      report.warn("AT importada ligada a um card (conferir)", `${contact.name} · ${company} → card ${deal.deal_id} (${sum.status})`);
      const task = atTask(actsOf.get(deal.deal_id) ?? [], null);
      if (task && !takenActivities.has(task.id)) { activityRows.push({ atId: id, kind: "at", activityId: task.id }); takenActivities.add(task.id); }
    } else {
      pending++;
      report.warn("AT importada sem card (fica marcada; o LO confere o desfecho)", `${contact.name} · ${company} · ${c.at_marcada_em}`);
    }
  }

  await chunked(atRows, (data) => db.at.createMany({ data }));
  await chunked(eventRows, (data) => db.atEvent.createMany({ data }));
  await chunked(activityRows, (data) => db.atPipedriveActivity.createMany({ data }));
  report.count("ATs do app antigo", oldAts.length);
  report.count("ATs importadas (at_marcada_em sem linha em ats)", linked + pending);
  report.count("  ligadas a um card", linked);
  report.count("  sem card (pendentes)", pending);
  report.count("Eventos de AT", eventRows.length);
  report.count("Tasks ligadas a ATs", activityRows.length);
  if (statusDiffs) report.note(`${statusDiffs} AT(s) com o resumo antigo diferente do log: vale o log (DM-05).`);
}
