import prisma from "@/backend/services/db";
import { getCurrentPeriod } from "@/backend/services/cycles";
import { countReconciliation } from "@/backend/services/ats";
import { loadCadenceContext, nextTouchOf, planSelect, ymdOf } from "@/backend/services/queue/context";
import { addDays, dayStartUtc } from "@/lib/date-only";
import { ymdDate } from "@/lib/outbound/dates";
import {
  advanced, hunterShare, lateSeverity, prospectionSignal, rate, replyRates, topConverter, weekPace,
  type AdvanceCard, type ConversionRow, type ReplyCount,
} from "@/lib/outbound/metrics";
import { getHunterWeek, mondayOf } from "./hunter-week";
export { getHunterWeek, getHunterScoreConfig, updateHunterScoreConfig } from "./hunter-week";
import { conversionCounts, replyCounts, touchCounts, weekTouchesByMember, type ConversionCount, type ReplyCountRow, type TouchCount } from "./queries";

// Painel semanal (A5a): the 12 approved questions of context.md §16 for one week. Week numbers
// (ATs, touches, prospection, retomadas) use the week's dates; rates and conversion (Q4, Q8, Q9)
// are cycle-to-date. Hunters = the week's cycle members with HUNTER or INGRESSANTE.

const NO_SECTOR = "Sem setor";
const NO_PERSONA = "Sem persona confirmada";
const sectorSelect = { select: { id: true, name: true } } as const;

async function weekOf(weekId: string | undefined, cycleId: string | undefined, today: Date) {
  const id = weekId ?? (await getCurrentPeriod(cycleId ?? null, today)).week?.id;
  if (!id) return null;
  return prisma.week.findUnique({
    where: { id },
    select: { id: true, number: true, startsOn: true, endsOn: true, atTarget: true, companyTarget: true, cycle: { select: { id: true, code: true, name: true } } },
  });
}

/** Q8 rows keyed by step, channel or template. */
function foldReplies<K extends string | number>(
  touches: TouchCount[], replies: ReplyCountRow[], keyT: (t: TouchCount) => K | null, keyR: (r: ReplyCountRow) => K | null,
) {
  const by = new Map<K, ReplyCount>();
  const at = (k: K) => by.get(k) ?? by.set(k, { sent: 0, replies: 0, positive: 0 }).get(k)!;
  for (const t of touches) { const k = keyT(t); if (k !== null) at(k).sent += t.sent; }
  for (const r of replies) { const k = keyR(r); if (k !== null) { at(k).replies += r.replies; at(k).positive += r.positive; } }
  return by;
}

async function rates(cycleId: string) {
  const [touches, replies, steps, templates] = await Promise.all([
    touchCounts(cycleId), replyCounts(cycleId),
    prisma.cadenceStep.findMany({ orderBy: { step: "asc" }, select: { step: true, label: true, channel: true } }),
    prisma.messageTemplate.findMany({ select: { id: true, code: true, version: true, step: true } }),
  ]);
  const byStep = foldReplies(touches, replies, (t) => t.step, (r) => r.step);
  const byChannel = foldReplies(touches, replies, (t) => t.channel, (r) => r.channel);
  const byTemplate = foldReplies(touches, replies, (t) => t.templateId, (r) => r.templateId);
  const label = (s: number) => (s === 0 ? "Antes do 1º toque" : steps.find((x) => x.step === s)?.label ?? `Toque ${s}`);
  const tpl = new Map(templates.map((t) => [t.id, t]));
  const unknown = replies.filter((r) => r.step === null).reduce((n, r) => n + r.replies, 0);
  return {
    byStep: [...byStep].sort(([a], [b]) => a - b).map(([step, c]) => ({ step, label: label(step), ...replyRates(c) })),
    byChannel: [...byChannel].map(([channel, c]) => ({ channel, ...replyRates(c) })).sort((a, b) => b.sent - a.sent),
    byTemplate: [...byTemplate].map(([id, c]) => ({ templateId: id, code: tpl.get(id)?.code ?? "?", version: tpl.get(id)?.version ?? null, step: tpl.get(id)?.step ?? null, ...replyRates(c) }))
      .sort((a, b) => (a.step ?? 99) - (b.step ?? 99) || a.code.localeCompare(b.code)),
    /** replies whose touch wasn't recorded (no originStep) */
    unknownOrigin: unknown,
  };
}

function foldConversion(rows: ConversionCount[], key: (r: ConversionCount) => string | null, names: Map<string, string>, empty: string) {
  const by = new Map<string, ConversionRow & { prospects: number }>();
  for (const r of rows) {
    const k = key(r) ?? "";
    const row = by.get(k) ?? by.set(k, { key: k, label: k ? names.get(k) ?? "?" : empty, prospects: 0, positive: 0, ats: 0 }).get(k)!;
    row.prospects += r.prospects; row.positive += r.positive; row.ats += r.atsFromPositive;
  }
  return [...by.values()].map((r) => ({ ...r, positiveToAt: rate(r.ats, r.positive) })).sort((a, b) => +!a.key - +!b.key || b.ats - a.ats || b.positive - a.positive);
}

async function conversion(cycleId: string) {
  const [rows, sectors, personas] = await Promise.all([
    conversionCounts(cycleId),
    prisma.sector.findMany({ select: { id: true, name: true } }),
    prisma.persona.findMany({ select: { id: true, label: true } }),
  ]);
  const bySector = foldConversion(rows, (r) => r.sectorId, new Map(sectors.map((s) => [s.id, s.name])), NO_SECTOR);
  const byPersona = foldConversion(rows, (r) => r.personaId, new Map(personas.map((p) => [p.id, p.label])), NO_PERSONA);
  const total = (f: keyof ConversionCount) => rows.reduce((n, r) => n + (r[f] as number), 0);
  return {
    bySector, byPersona,
    prospectToAt: rate(total("ats"), total("prospects")),
    positiveToAt: rate(total("atsFromPositive"), total("positive")),
    top: { sector: topConverter(bySector.filter((r) => r.key)), persona: topConverter(byPersona.filter((r) => r.key)) },
  };
}

/** Q10: ATs whose card reached an advance stage, from the mirrored history (pd_deal_stage). */
async function advanceCards(dealIds: number[]) {
  const [stages, deals, adv] = await Promise.all([
    dealIds.length ? prisma.pdDealStage.findMany({ where: { dealId: { in: dealIds } }, select: { dealId: true, stageId: true } }) : [],
    dealIds.length ? prisma.pdDeal.findMany({ where: { dealId: { in: dealIds } }, select: { dealId: true, status: true } }) : [],
    prisma.pipedriveStage.findMany({ where: { countsAsAdvance: true }, select: { stageId: true } }),
  ]);
  const cards = new Map<number, AdvanceCard>(deals.map((d) => [d.dealId, { status: d.status, stageIds: stages.filter((s) => s.dealId === d.dealId).map((s) => s.stageId) }]));
  return { cards, advanceStages: new Set(adv.map((s) => s.stageId)) };
}

export async function getWeekPanel({ weekId, cycleId }: { weekId?: string; cycleId?: string }, now = new Date()) {
  const ctx = await loadCadenceContext(now);
  const week = await weekOf(weekId, cycleId, ymdDate(ctx.today));
  if (!week) return { today: ctx.today, week: null };

  const startsOn = ymdOf(week.startsOn), endsOn = ymdOf(week.endsOn);
  const range = { gte: week.startsOn, lte: week.endsOn };
  const members = await prisma.cycleMember.findMany({
    where: { cycleId: week.cycle.id, roles: { hasSome: ["HUNTER", "INGRESSANTE"] } },
    select: { member: { select: { id: true, displayName: true, login: true } } },
  });
  const hunters = members.map((m) => m.member).sort((a, b) => a.displayName.localeCompare(b.displayName));
  const ids = hunters.map((h) => h.id);
  const [allocations, ats, prospections, weekTouches, resumptionsDue, resumptionsOverdue, reconciliation] = await Promise.all([
    prisma.allocation.findMany({ where: { weekId: week.id }, select: { memberId: true, sector: { select: { name: true } } } }),
    prisma.at.findMany({
      // ATs Diagnósticas (the weekly target); a hackathon cycle can overlap a regular one: only this cycle's ATs (and the queue's)
      where: { type: "DIAGNOSTICO", bookedAt: { gte: dayStartUtc(startsOn, ctx.timezone), lt: dayStartUtc(addDays(endsOn, 1), ctx.timezone) }, OR: [{ cycleId: week.cycle.id }, { cycleId: null }] },
      select: {
        id: true, hunterId: true, status: true, bookedAt: true, pipedriveDealId: true, pipedriveStageId: true,
        contact: { select: { company: { select: { sector: sectorSelect } } } },
        approach: { select: { contact: { select: { company: { select: { sector: sectorSelect } } } } } },
      },
    }),
    prisma.companyProspection.groupBy({ by: ["memberId"], where: { prospectedOn: range }, _count: { _all: true } }),
    weekTouchesByMember(startsOn, endsOn),
    prisma.resumption.count({ where: { resumedAt: null, resumeOn: range, approach: { memberId: { in: ids } } } }),
    prisma.resumption.count({ where: { resumedAt: null, resumeOn: { lt: week.startsOn }, approach: { memberId: { in: ids } } } }),
    countReconciliation(),
  ]);

  // Q5 today: each hunter's IN_CADENCE approaches whose next touch is late (same rule as Envios de hoje)
  const inCadence = await prisma.approach.findMany({ where: { memberId: { in: ids }, status: "IN_CADENCE" }, select: planSelect });
  const lateToday = new Map<string, number>();
  for (const a of inCadence) if (nextTouchOf(a, ctx)?.late) lateToday.set(a.memberId, (lateToday.get(a.memberId) ?? 0) + 1);

  const { cards, advanceStages } = await advanceCards(ats.flatMap((a) => (a.pipedriveDealId === null ? [] : [a.pipedriveDealId])));
  const advancedIds = new Set(ats.filter((a) => advanced(a, cards, advanceStages)).map((a) => a.id));

  const sectorOf = new Map(allocations.map((a) => [a.memberId, a.sector.name]));
  const prospected = new Map(prospections.map((p) => [p.memberId, p._count._all]));
  const touched = new Map(weekTouches.map((t) => [t.memberId, t]));
  const share = hunterShare(week.atTarget, hunters.length);
  const byHunter = hunters.map((h) => {
    const mine = ats.filter((a) => a.hunterId === h.id);
    const t = touched.get(h.id) ?? { sent: 0, late: 0 };
    const companies = prospected.get(h.id) ?? 0;
    const late = lateToday.get(h.id) ?? 0;
    return {
      memberId: h.id, name: h.displayName, login: h.login, sector: sectorOf.get(h.id) ?? null,
      ats: mine.length, advanced: mine.filter((a) => advancedIds.has(a.id)).length, share,
      companies, prospection: prospectionSignal(companies, week.companyTarget),
      touches: t.sent, lateTouches: t.late, onTime: rate(t.sent - t.late, t.sent), lateToday: late, severity: lateSeverity(late),
    };
  });
  const memberIds = new Set(ids);
  const noHunter = ats.filter((a) => !a.hunterId || !memberIds.has(a.hunterId)).length;

  const sectors = new Map<string, { sectorId: string | null; name: string; ats: number }>();
  for (const a of ats) {
    const s = (a.contact ?? a.approach?.contact)?.company?.sector;
    const k = s?.id ?? "";
    (sectors.get(k) ?? sectors.set(k, { sectorId: s?.id ?? null, name: s?.name ?? NO_SECTOR, ats: 0 }).get(k)!).ats++;
  }

  const todayStart = dayStartUtc(ctx.today, ctx.timezone);
  const [rateRows, conv, hunterWeek] = await Promise.all([rates(week.cycle.id), conversion(week.cycle.id), getHunterWeek(mondayOf(startsOn), now)]);
  return {
    today: ctx.today,
    week: { id: week.id, number: week.number, startsOn, endsOn, atTarget: week.atTarget, companyTarget: week.companyTarget, cycle: week.cycle, partial: ctx.today <= endsOn },
    pace: weekPace({ done: ats.length, doneBeforeToday: ats.filter((a) => a.bookedAt < todayStart).length, target: week.atTarget, startsOn, endsOn, today: ctx.today, holidays: ctx.holidays }), // Q3
    sectors: [...sectors.values()].sort((a, b) => +!a.sectorId - +!b.sectorId || b.ats - a.ats || a.name.localeCompare(b.name)), // no sector last // Q1, Q7
    hunters: byHunter, // Q5, Q6, Q7
    noHunter, // ATs of the week without a hunter of this cycle (queue or another cycle)
    // Q2: the best-ranked hunter of this cycle (an overlapping hackathon's ingressantes don't win here); full ranking at /api/metrics/hunter-week
    hunterOfWeek: hunterWeek.ranking.find((r) => memberIds.has(r.memberId)) ?? null,
    advanced: { count: advancedIds.size, of: ats.length }, // Q10
    resumptions: { dueThisWeek: resumptionsDue, overdue: resumptionsOverdue }, // Q11
    reconciliation: reconciliation.total, // Q12
    rates: rateRows, // Q8 (cycle-to-date)
    conversion: conv, // Q4, Q9 (cycle-to-date)
  };
}
