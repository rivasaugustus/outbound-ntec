import type { Source, Target } from "../lib/db";
import type { Report } from "../lib/report";
import type { People } from "./people";
import {
  cycleEnds, cycleKindOf, cycleStatusOf, mergeWeekPeriods, experimentStatusOf, pendingEmail, latestBy, localYmd, modeOf, type CycleSpan, type Role,
} from "../lib/transforms";

// Phase 3 (mapping.md "Tempo"): periods → cycle, period_members → cycle_member, safras → week,
// alocacoes → allocation, goals → week.atTarget, ab_testes → experiment (record only).
// Cycles and weeks keep the old ids (period id, safra id).

type Period = { id: string; name: string; kind: string; status: string; started_at: Date; closed_at: Date | null; created_at: Date };
type Safra = { id: string; period_id: string; numero: number; inicio: string; fim: string };
type Alocacao = { safra_id: string; user_id: string; sector_id: string; subsector_id: string | null; meta_empresas: number; vigente_desde: Date };

/** `cycleOf` maps every old period id to its cycle: itself, or the host it was merged into (C2b/C2c use it). */
export type Time = { cycleIds: Set<string>; currentCycleId: string | null; weekIds: Set<string>; cycleOf: Map<string, string> };

const day = (ymd: string) => new Date(`${ymd}T00:00:00Z`);

export async function loadTime(src: Source, db: Target, report: Report, people: People, overrides: Map<string, Role[]>): Promise<Time> {
  const [periods, safras] = await Promise.all([
    src.rows<Period>(`SELECT id::text, name, kind, status, started_at, closed_at, created_at FROM public.periods`),
    src.rows<Safra>(`SELECT id::text, period_id::text, numero, inicio::text AS inicio, fim::text AS fim FROM public.safras`),
  ]);

  // ── cycles
  const lastFim = new Map<string, string>();
  for (const s of safras) if (s.fim > (lastFim.get(s.period_id) ?? "")) lastFim.set(s.period_id, s.fim);
  const valid = periods.filter((p) => {
    if (cycleKindOf(p.kind)) return true;
    report.warn("Período de tipo desconhecido (não migrado)", `${p.name}: ${p.kind}`);
    return false;
  });
  const spans: CycleSpan[] = valid.map((p) => ({
    id: p.id, code: p.name.trim(), startsOn: localYmd(p.started_at),
    // the later of the last week and the closing day (an open cycle ends at its last week, if any)
    endsOn: [lastFim.get(p.id), p.closed_at ? localYmd(p.closed_at) : undefined].filter(Boolean).sort().at(-1) ?? null,
  }));
  // week-only periods inside the cycle that holds the weeks are merged into it (Mc Leadinho)
  const alias = mergeWeekPeriods(spans.map((sp) => ({ ...sp, kind: valid.find((p) => p.id === sp.id)!.kind, hasWeeks: lastFim.has(sp.id) })));
  const codeOf = new Map(spans.map((sp) => [sp.id, sp.code]));
  for (const [from, to] of alias) report.warn("Período de uma semana juntado ao ciclo que tem as semanas (contatos, empresas e participantes vão para ele)", `${codeOf.get(from)} → ${codeOf.get(to)}`);
  const cycleOf = new Map(spans.map((sp) => [sp.id, alias.get(sp.id) ?? sp.id]));
  const { spans: ended, capped } = cycleEnds(spans.filter((sp) => !alias.has(sp.id)));
  for (const c of capped) report.warn("Períodos com datas sobrepostas (fim ajustado; o LO revisa em Ciclos)", `${c.code}: ${c.from} → ${c.to}`);

  const active = valid.filter((p) => !alias.has(p.id) && cycleStatusOf(p.status) === "ACTIVE").sort((a, b) => +b.started_at - +a.started_at);
  if (active.length > 1) report.warn("Mais de um período ativo (só o mais recente ficou ativo)", active.slice(1).map((p) => p.name).join(", "));
  const currentCycleId = active[0]?.id ?? null;
  const usedCodes = new Set<string>();
  const kindOf = new Map<string, "CYCLE" | "HACKATHON">();
  for (const s of ended) {
    const p = valid.find((x) => x.id === s.id)!;
    let code = s.code;
    for (let n = 2; usedCodes.has(code); n++) code = `${s.code} (${n})`;
    if (code !== s.code) report.warn("Períodos com o mesmo nome (código com sufixo)", `${s.code} → ${code}`);
    usedCodes.add(code);
    const status = cycleStatusOf(p.status);
    const kind = cycleKindOf(p.kind)!;
    kindOf.set(p.id, kind);
    await db.cycle.create({ data: {
      id: p.id, code, name: code, kind, status: status === "ACTIVE" && p.id !== currentCycleId ? "CLOSED" : status,
      startsOn: day(s.startsOn), endsOn: s.endsOn ? day(s.endsOn) : null, closedAt: p.closed_at, createdAt: p.created_at,
    } });
  }
  report.count("Ciclos e hackathons", ended.length);
  if (!currentCycleId) report.warn("Nenhum período ativo", "papéis de time_comercial e ETL_ROLE_OVERRIDES não aplicados");

  // ── cycle members: HUNTER in a cycle, INGRESSANTE in a hackathon; current cycle also gets time_comercial.papel
  const members = await src.rows<{ period_id: string; user_id: string; joined_at: Date }>(`SELECT period_id::text, user_id::text, joined_at FROM public.period_members`);
  const roster = new Map<string, { cycleId: string; memberId: string; roles: Set<Role>; joinedAt?: Date }>();
  const add = (cycleId: string, memberId: string, roles: Role[], joinedAt?: Date) => {
    const k = `${cycleId}|${memberId}`;
    const cur = roster.get(k) ?? { cycleId, memberId, roles: new Set<Role>(), joinedAt };
    for (const r of roles) cur.roles.add(r);
    if (joinedAt && (!cur.joinedAt || joinedAt < cur.joinedAt)) cur.joinedAt = joinedAt; // merged periods: earliest
    roster.set(k, cur);
  };
  for (const m of members) {
    const cycleId = cycleOf.get(m.period_id);
    const kind = cycleId && kindOf.get(cycleId);
    if (!cycleId || !kind) continue;
    if (!people.ids.has(m.user_id)) { report.warn("Participante de período sem pessoa (não migrado)", m.user_id); continue; }
    add(cycleId, m.user_id, [kind === "CYCLE" ? "HUNTER" : "INGRESSANTE"], m.joined_at);
  }
  if (currentCycleId) {
    for (const [memberId, role] of people.papel) add(currentCycleId, memberId, [role]);
    for (const [email, roles] of overrides) {
      let memberId = people.byEmail.get(email);
      // a team member without an old-app account got `<login>@pendente.invalid`: the override's
      // e-mail (given by the user) replaces it when its local part is that login
      const pending = pendingEmail(email.split("@")[0]);
      if (!memberId && people.byEmail.has(pending)) {
        memberId = people.byEmail.get(pending)!;
        await db.member.update({ where: { id: memberId }, data: { email } });
        people.byEmail.delete(pending); people.byEmail.set(email, memberId);
        report.warn("ETL_ROLE_OVERRIDES: e-mail provisório trocado pelo informado", `${pending} → ${email}`);
      }
      if (!memberId) { report.warn("ETL_ROLE_OVERRIDES: e-mail sem pessoa", email); continue; }
      const k = `${currentCycleId}|${memberId}`;
      roster.delete(k);
      add(currentCycleId, memberId, roles);
    }
  }
  // open question for the user: period_members makes everyone HUNTER; papel adds CN etc. on top
  if (currentCycleId) for (const r of roster.values()) {
    if (r.cycleId === currentCycleId && r.roles.has("HUNTER") && (["CN", "LO", "GC"] as Role[]).some((x) => r.roles.has(x))) {
      report.warn("Ciclo atual: HUNTER junto com CN/LO/GC (confirmar com o Augustus)", `${r.memberId}: ${[...r.roles].join("+")}`);
    }
  }
  await db.cycleMember.createMany({ data: [...roster.values()].map((r) => ({ cycleId: r.cycleId, memberId: r.memberId, roles: [...r.roles], ...(r.joinedAt && { joinedAt: r.joinedAt }) })) });
  report.count("Participações em ciclos (cycle_member)", roster.size);

  // ── weeks (same id as the safra); overlapping or repeated numbers are skipped and listed
  const alocs = await src.rows<Alocacao>(`SELECT safra_id::text, user_id::text, sector_id::text, subsector_id::text, meta_empresas, vigente_desde FROM public.alocacoes`);
  const { kept, dropped } = latestBy(alocs, (a) => `${a.safra_id}|${a.user_id}`, (a) => a.vigente_desde);
  const weekIds = new Set<string>();
  const weeksOf = new Map<string, string[]>();
  for (const [cycleId, list] of Map.groupBy(safras.filter((s) => kindOf.has(s.period_id)), (s) => s.period_id)) {
    const taken: Safra[] = [];
    for (const s of [...list].sort((a, b) => a.inicio.localeCompare(b.inicio))) {
      const clash = taken.find((t) => t.numero === s.numero || (s.inicio <= t.fim && t.inicio <= s.fim));
      if (clash || s.numero < 1 || s.fim < s.inicio) { report.warn("Safra inválida ou sobreposta (não migrada)", `${cycleId} S${s.numero} ${s.inicio}–${s.fim}`); continue; }
      const { value, divergent } = modeOf(kept.filter((a) => a.safra_id === s.id).map((a) => a.meta_empresas));
      if (divergent) report.warn("Meta de empresas diferente entre hunters na mesma semana (ficou a mais comum)", `${cycleId} S${s.numero}: ${value}`);
      await db.week.create({ data: { id: s.id, cycleId, number: s.numero, startsOn: day(s.inicio), endsOn: day(s.fim), companyTarget: value } });
      taken.push(s); weekIds.add(s.id);
      weeksOf.set(cycleId, [...(weeksOf.get(cycleId) ?? []), s.id]);
    }
  }
  report.count("Semanas (week)", weekIds.size);
  const range = new Map(ended.map((c) => [c.id, c]));
  for (const s of safras.filter((x) => weekIds.has(x.id))) {
    const c = range.get(s.period_id)!;
    if (s.inicio < c.startsOn || (c.endsOn && s.fim > c.endsOn)) report.warn("Semana fora das datas do ciclo (o LO ajusta em Ciclos)", `${c.code} S${s.numero} ${s.inicio}–${s.fim} (ciclo ${c.startsOn}–${c.endsOn ?? "sem fim"})`);
  }

  // ── team AT target (goals without user and group) → weeks of the current cycle
  const goals = await src.rows<{ ats_semana: number | null; updated_at: Date }>(`SELECT ats_semana, updated_at FROM public.goals WHERE user_id IS NULL AND group_id IS NULL`);
  const teamGoal = latestBy(goals.filter((g) => g.ats_semana !== null), () => "team", (g) => g.updated_at).kept[0];
  const individual = await src.rows<{ n: number }>(`SELECT count(*)::int AS n FROM public.goals WHERE user_id IS NOT NULL OR group_id IS NOT NULL`);
  if (individual[0]?.n) report.warn("Metas por hunter ou grupo (não migradas: a meta agora é da equipe)", `${individual[0].n} linhas`);
  if (teamGoal && currentCycleId && weeksOf.get(currentCycleId)?.length) {
    await db.week.updateMany({ where: { cycleId: currentCycleId }, data: { atTarget: teamGoal.ats_semana } });
    report.note(`Meta de ATs da equipe (${teamGoal.ats_semana}/semana) aplicada às semanas do ciclo atual.`);
  }

  // ── allocations: the latest per week + hunter; sector must be top-level, subsector its child
  const parentOf = new Map((await db.sector.findMany({ select: { id: true, parentId: true } })).map((s) => [s.id, s.parentId]));
  if (dropped.length) report.note(`${dropped.length} alocações antigas substituídas por uma mais recente (vigente_desde) na mesma semana.`);
  const allocations = kept.filter((a) => weekIds.has(a.safra_id)).filter((a) => {
    const ok = people.ids.has(a.user_id) && parentOf.get(a.sector_id) === null
      && (!a.subsector_id || parentOf.get(a.subsector_id) === a.sector_id);
    if (!ok) report.warn("Alocação com pessoa ou setor inválido (não migrada)", `${a.safra_id} ${a.user_id} ${a.sector_id}/${a.subsector_id ?? "-"}`);
    return ok;
  });
  await db.allocation.createMany({ data: allocations.map((a) => ({ weekId: a.safra_id, memberId: a.user_id, sectorId: a.sector_id, subsectorId: a.subsector_id })) });
  report.count("Alocações", allocations.length);

  // ── A/B tests: only the record (the old app compared dimensions, the new one compares messages)
  const tests = await src.rows<{ nome: string; descricao: string | null; status: string; conclusao: string | null; safra_inicial_id: string; safra_final_id: string; dimensao: string; created_at: Date }>(
    `SELECT nome, descricao, status, conclusao, safra_inicial_id::text, safra_final_id::text, dimensao, created_at FROM public.ab_testes`);
  let experiments = 0;
  for (const t of tests) {
    if (!weekIds.has(t.safra_inicial_id) || !weekIds.has(t.safra_final_id)) { report.warn("Teste A/B com safra que não migrou (não migrado)", t.nome); continue; }
    const status = experimentStatusOf(t.status);
    if (!status) report.warn("Teste A/B com status desconhecido (ficou planejado)", `${t.nome}: ${t.status}`);
    await db.experiment.create({ data: {
      name: t.nome, description: [t.descricao, `Dimensão no app antigo: ${t.dimensao}`].filter(Boolean).join("\n\n"),
      status: status ?? "PLANNED", startWeekId: t.safra_inicial_id, endWeekId: t.safra_final_id, conclusion: t.conclusao, createdAt: t.created_at,
    } });
    experiments++;
  }
  report.count("Testes A/B (só registro)", experiments);

  // ── competition_settings: replaced by the hackathon cycle; listed to compare
  for (const c of await src.rows<{ start_date: string; end_date: string | null }>(`SELECT start_date::text, end_date::text FROM public.competition_settings`)) {
    report.note(`competition_settings: ${c.start_date} a ${c.end_date ?? "(sem fim)"}; conferir com o hackathon em Ciclos.`);
  }

  return { cycleIds: new Set(ended.map((s) => s.id)), currentCycleId, weekIds, cycleOf };
}
