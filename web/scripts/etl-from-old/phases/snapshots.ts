import type { Source, Target } from "../lib/db";
import type { Report } from "../lib/report";
import type { People } from "./people";
import type { Time } from "./time";
import type { Prisma } from "../../../src/generated/prisma/client";

// Phase 6 (mapping.md "Competição"): period_snapshots → cycle_snapshot, for cycles that are closed.
// The week-only periods merged into an open cycle (Mc Leadinho S1–S3) are NOT loaded: their frozen
// points used the old formula, and week_score holds the new one's fields (M, C, R, A, P…), which the
// old rows don't have. The LO closes those weeks in the new app, which recomputes them from the
// imported data; the old points are listed in the report for the C2d comparison (and stay in the dump).

type OldSnapshot = {
  period_id: string; period: string; hunter_id: string; hunter_name: string; group_name: string; subgroup_name: string; points: string; contacts_count: number;
  ats_count: number; leads_count: number; propostas_count: number; aprovacoes_count: number; vendas_count: number; weekly_wins: number; first_at_bonus: boolean;
  extra: Prisma.InputJsonObject; frozen_at: Date; sent: number[];
};

export async function loadSnapshots(src: Source, db: Target, report: Report, people: People, time: Time) {
  const rows = await src.rows<OldSnapshot>(`SELECT s.period_id::text, p.name AS period, s.hunter_id::text, s.hunter_name, s.group_name, s.subgroup_name, s.points::text,
    s.contacts_count, s.ats_count, s.leads_count, s.propostas_count, s.aprovacoes_count, s.vendas_count, s.weekly_wins, s.first_at_bonus, s.extra, s.frozen_at,
    ARRAY[s.sent1, s.sent2, s.sent3, s.sent4, s.sent5]::int[] AS sent
    FROM public.period_snapshots s JOIN public.periods p ON p.id = s.period_id`);
  const closed = new Set((await db.cycle.findMany({ where: { status: "CLOSED" }, select: { id: true } })).map((c) => c.id));
  const data: Prisma.CycleSnapshotCreateManyInput[] = [];
  for (const r of rows) {
    const cycleId = time.cycleOf.get(r.period_id);
    if (!cycleId || !closed.has(cycleId)) {
      report.warn("Snapshot de período não carregado (ciclo aberto: a semana é fechada no app novo)", `${r.period} · ${r.hunter_name}: ${r.points} pts`);
      continue;
    }
    if (!people.ids.has(r.hunter_id)) { report.warn("Snapshot de hunter sem membro (não carregado)", `${r.period} · ${r.hunter_name}`); continue; }
    data.push({
      cycleId, memberId: r.hunter_id, points: r.points, frozenAt: r.frozen_at,
      data: {
        sent: r.sent, contacts: r.contacts_count, ats: r.ats_count, leads: r.leads_count, proposals: r.propostas_count, approvals: r.aprovacoes_count, sales: r.vendas_count,
        weeklyWins: r.weekly_wins, firstAtBonus: r.first_at_bonus, groupName: r.group_name, subgroupName: r.subgroup_name, hunterName: r.hunter_name, extra: r.extra,
      },
    });
  }
  await db.cycleSnapshot.createMany({ data });
  report.count("Snapshots de ciclo", data.length);
}
