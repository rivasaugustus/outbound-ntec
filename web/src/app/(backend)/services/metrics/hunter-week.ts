import prisma from "@/backend/services/db";
import { addDays, dayStartUtc, todayYmd } from "@/lib/date-only";
import { agendaSlots, FUNNEL_RANK, funnelEntries, hunterScoreConfig, rankHunters, type HunterScoreConfig, type WeekCounts } from "@/lib/outbound/hunter-score";

// Hunter da Semana (P2, user spec 2026-12-05): M, C, R, A, P per hunter for one Monday→Sunday week,
// then the score and the ranking (lib/outbound/hunter-score.ts).

/** Monday of the week that contains `ymd`. */
export function mondayOf(ymd: string): string {
  const wd = new Date(`${ymd.slice(0, 10)}T00:00:00.000Z`).getUTCDay(); // 0 = Sunday
  return addDays(ymd.slice(0, 10), -((wd + 6) % 7));
}

async function orgSettings() {
  const org = await prisma.orgConfig.findUnique({ where: { id: 1 }, select: { timezone: true, hunterScore: true } });
  return { timezone: org?.timezone ?? "America/Sao_Paulo", config: hunterScoreConfig(org?.hunterScore) };
}

export async function getHunterScoreConfig() {
  return (await orgSettings()).config;
}

export async function updateHunterScoreConfig(config: HunterScoreConfig) {
  await prisma.orgConfig.update({ where: { id: 1 }, data: { hunterScore: config } });
  return config;
}

type DealFacts = { memberId: string | null; wonTime: Date | null; stages: { rank: number; enteredAt: Date }[] };

/** Stage history (with funnel rank) and won time of the given cards. */
async function dealFacts(dealIds: number[]): Promise<Map<number, DealFacts>> {
  if (!dealIds.length) return new Map();
  const [deals, stages, ranks] = await Promise.all([
    prisma.pdDeal.findMany({ where: { dealId: { in: dealIds } }, select: { dealId: true, memberId: true, wonTime: true } }),
    prisma.pdDealStage.findMany({ where: { dealId: { in: dealIds } }, select: { dealId: true, stageId: true, enteredAt: true } }),
    prisma.pipedriveStage.findMany({ select: { stageId: true, funnelStage: true } }),
  ]);
  const rankOf = new Map(ranks.flatMap((r) => (r.funnelStage in FUNNEL_RANK ? [[r.stageId, FUNNEL_RANK[r.funnelStage]] as const] : [])));
  return new Map(deals.map((d) => [d.dealId, {
    memberId: d.memberId, wonTime: d.wonTime,
    stages: stages.flatMap((s) => (s.dealId === d.dealId && rankOf.has(s.stageId) ? [{ rank: rankOf.get(s.stageId)!, enteredAt: s.enteredAt }] : [])),
  }]));
}

/** The ranking for the week containing `date` (default: today). */
export async function getHunterWeek(date: string | undefined, now = new Date()) {
  const { timezone, config } = await orgSettings();
  const monday = mondayOf(date ?? todayYmd(timezone, now));
  const sunday = addDays(monday, 6);
  const start = dayStartUtc(monday, timezone), end = dayStartUtc(addDays(monday, 7), timezone);
  const inWeek = (t: Date | null) => !!t && t >= start && t < end;

  const counts = new Map<string, WeekCounts & { pending: number }>();
  const of = (id: string) => counts.get(id) ?? counts.set(id, { M: 0, C: 0, R: 0, A: 0, P: 0, pending: 0 }).get(id)!;

  // M: ATs Diagnósticas booked in the week (C too: only diagnostics are on the agenda; later steps come from the card)
  const booked = await prisma.at.groupBy({ by: ["hunterId"], where: { type: "DIAGNOSTICO", bookedAt: { gte: start, lt: end }, hunterId: { not: null } }, _count: { _all: true } });
  for (const b of booked) of(b.hunterId!).M += b._count._all;

  // C, R: any AT that ever had a meeting time in the week, read from its event log
  const agenda = await prisma.at.findMany({
    where: { type: "DIAGNOSTICO", hunterId: { not: null }, events: { some: { newScheduledFor: { gte: start, lt: end } } } },
    select: { hunterId: true, pipedriveDealId: true, events: { select: { type: true, occurredAt: true, createdAt: true, newScheduledFor: true } } },
  });

  // A, P: cards that entered a stage (or were won) in the week, plus the agenda's cards (realized by skipping)
  const moved = await prisma.pdDealStage.findMany({ where: { enteredAt: { gte: start, lt: end } }, select: { dealId: true }, distinct: ["dealId"] });
  const won = await prisma.pdDeal.findMany({ where: { wonTime: { gte: start, lt: end } }, select: { dealId: true } });
  const dealIds = [...new Set([...moved, ...won].map((d) => d.dealId).concat(agenda.flatMap((a) => (a.pipedriveDealId === null ? [] : [a.pipedriveDealId]))))];
  const facts = await dealFacts(dealIds);
  const entries = new Map([...facts].map(([id, f]) => [id, funnelEntries(f.stages, f.wonTime)]));

  for (const a of agenda) {
    const realizedAt = a.pipedriveDealId === null ? null : entries.get(a.pipedriveDealId)?.realizedAt ?? null;
    for (const s of agendaSlots(a.events, realizedAt)) {
      if (!inWeek(s.time)) continue;
      const c = of(a.hunterId!);
      if (s.outcome === "pending") c.pending++;
      else { c.C++; if (s.outcome === "done") c.R++; }
    }
  }

  // the lead belongs to the AT's hunter; the card's Hunter field only for cards without an AT
  const atHunter = new Map((await prisma.at.findMany({ where: { pipedriveDealId: { in: dealIds } }, select: { pipedriveDealId: true, hunterId: true } }))
    .map((a) => [a.pipedriveDealId!, a.hunterId]));
  for (const [dealId, e] of entries) {
    const hunter = atHunter.has(dealId) ? atHunter.get(dealId) : facts.get(dealId)!.memberId;
    if (!hunter) continue;
    if (inWeek(e.aprofAt)) of(hunter).A++;
    if (inWeek(e.propostaAt)) of(hunter).P++;
  }

  const members = await prisma.member.findMany({ where: { id: { in: [...counts.keys()] } }, select: { id: true, displayName: true, login: true } });
  const name = new Map(members.map((m) => [m.id, m]));
  const ranking = rankHunters([...counts].map(([memberId, c]) => ({ memberId, name: name.get(memberId)?.displayName ?? "?", login: name.get(memberId)?.login ?? null, ...c })), config);
  return {
    week: { monday, sunday }, config,
    ranking: ranking.map((r, i) => ({ position: i + 1, ...r })),
    /** meetings of the week still without an outcome (ahead, or past and not registered): out of C and R until it arrives */
    pending: [...counts.values()].reduce((n, c) => n + c.pending, 0),
  };
}
