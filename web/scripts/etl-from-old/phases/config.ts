import type { Source, Target } from "../lib/db";
import type { Report } from "../lib/report";
import { latestBy, sizeCode } from "../lib/transforms";

// Phase 2 (mapping.md "Configuração"): sectors (same ids), company sizes, message templates,
// holidays, stage targets. Personas, cadence and stages were seeded by seedDefaults.

type SectorRow = { id: string; name: string; parent_id: string | null; sort: number; active: boolean; created_at: Date };
type TemplateRow = { code: string; step: number; body: string; updated_at: Date; sector_id?: string; persona?: string };

export type Config = { sectorIds: Set<string>; sizeByLabel: Map<string, string> };

/** Parents before children (the sector depth trigger checks the parent). */
function byDepth(rows: SectorRow[]): SectorRow[] {
  const ids = new Set(rows.map((r) => r.id));
  const out: SectorRow[] = [];
  const placed = new Set<string>();
  let pending = rows;
  while (pending.length) {
    const ready = pending.filter((r) => !r.parent_id || !ids.has(r.parent_id) || placed.has(r.parent_id));
    if (!ready.length) throw new Error("Setores com ciclo de parent_id");
    for (const r of ready) { out.push(r); placed.add(r.id); }
    pending = pending.filter((r) => !placed.has(r.id));
  }
  return out;
}

export async function loadConfig(src: Source, db: Target, report: Report): Promise<Config> {
  // sectors
  const sectors = byDepth(await src.rows<SectorRow>(`SELECT id::text, name, parent_id::text, sort, active, created_at FROM public.sectors`));
  const ids = new Set(sectors.map((s) => s.id));
  for (const s of sectors) {
    const parentId = s.parent_id && ids.has(s.parent_id) ? s.parent_id : null;
    if (s.parent_id && !parentId) report.warn("Subsetor com setor-pai inexistente (virou setor)", s.name);
    await db.sector.create({ data: { id: s.id, name: s.name.trim(), parentId, sort: s.sort, active: s.active, createdAt: s.created_at } });
  }
  report.count("Setores e subsetores", sectors.length);

  // company sizes: one per distinct companies.porte
  const portes = await src.rows<{ porte: string }>(`SELECT DISTINCT trim(porte) AS porte FROM public.companies WHERE porte IS NOT NULL AND trim(porte) <> '' ORDER BY 1`);
  const sizeByLabel = new Map<string, string>();
  const byCode = new Map<string, string>();
  for (const [i, { porte }] of portes.entries()) {
    const code = sizeCode(porte);
    let id = byCode.get(code);
    if (!id) { id = (await db.companySize.create({ data: { code, label: porte, sort: i } })).id; byCode.set(code, id); }
    else report.warn("Portes que viraram o mesmo código (juntados)", `${porte} → ${code}`);
    sizeByLabel.set(porte, id);
  }
  report.count("Portes (company_size)", byCode.size);

  // message templates: the default text per step, then per sector + persona
  const personas = new Map((await db.persona.findMany({ select: { id: true, code: true } })).map((p) => [p.code, p.id]));
  const steps = new Set((await db.cadenceStep.findMany({ select: { step: true } })).map((s) => s.step));
  const versionOf = new Map<string, number>();
  const nextVersion = (code: string) => { const v = (versionOf.get(code) ?? 0) + 1; versionOf.set(code, v); return v; };
  let templates = 0;

  const base = await src.rows<TemplateRow>(`SELECT code, step, body, updated_at FROM public.message_templates`);
  const sectorTpl = await src.rows<TemplateRow>(`SELECT code, step, body, updated_at, sector_id::text, persona FROM public.sector_templates`);
  const groups: { rows: TemplateRow[]; sectorId: string | null; personaId: string | null; label: string }[] = [];
  const keyOf = (t: TemplateRow) => `${t.step}|${t.sector_id ?? ""}|${t.persona ?? ""}`;
  for (const [, rows] of Map.groupBy([...base, ...sectorTpl], keyOf)) {
    const t = rows[0];
    if (!steps.has(t.step)) { report.warn("Mensagem de passo que não existe na cadência (não migrada)", `${t.code} (passo ${t.step})`); continue; }
    if (t.sector_id && !ids.has(t.sector_id)) { report.warn("Mensagem de setor inexistente (não migrada)", t.code); continue; }
    const personaId = t.persona ? personas.get(t.persona.trim()) ?? null : null;
    if (t.persona && !personaId) { report.warn("Mensagem de persona desconhecida (não migrada)", `${t.code}: ${t.persona}`); continue; }
    groups.push({ rows, sectorId: t.sector_id ?? null, personaId, label: t.code });
  }
  for (const g of groups) {
    // one active per (step, sector, persona): the most recently edited; older ones stay inactive
    const { kept: [active], dropped } = latestBy(g.rows, () => "k", (r) => r.updated_at);
    for (const r of [...dropped, active]) {
      await db.messageTemplate.create({ data: {
        code: r.code.trim(), version: nextVersion(r.code.trim()), step: r.step, sectorId: g.sectorId, personaId: g.personaId,
        body: r.body, active: r === active, createdAt: r.updated_at,
      } });
      templates++;
    }
    if (dropped.length) report.warn("Mais de uma mensagem para o mesmo passo/setor/persona (a mais recente ficou ativa)", `${g.label}: ${g.rows.length}`);
  }
  report.count("Mensagens (message_template)", templates);

  // holidays: the old ones on top of the seeded list
  const holidays = await src.rows<{ date: string; name: string }>(`SELECT date::text AS date, name FROM public.holidays`);
  for (const h of holidays) {
    const date = new Date(`${h.date}T00:00:00Z`);
    await db.holiday.upsert({ where: { date }, create: { date, name: h.name }, update: { name: h.name } });
  }
  report.count("Feriados do app antigo", holidays.length);

  // custom cadence offsets per hunter: no longer exist (global), only listed
  const cadence = await db.cadenceStep.findMany({ orderBy: { step: "asc" } });
  const offsets = await src.rows<{ user_id: string; o: number[] }>(`SELECT user_id::text, ARRAY[offset1, offset2, offset3, offset4, offset5] AS o FROM public.settings`);
  for (const s of offsets) {
    const diff = s.o.some((v, i) => cadence[i] && v !== cadence[i].offsetBusinessDays);
    if (diff) report.warn("Hunter com intervalos de cadência próprios (agora são globais)", `${s.user_id}: ${s.o.join(",")}`);
  }

  // stage targets
  const targets = await src.rows<{ stage_id: number; meta_dias: number }>(`SELECT stage_id, meta_dias FROM public.dashboard_tempo_etapas`);
  const stages = new Set((await db.pipedriveStage.findMany({ select: { stageId: true } })).map((s) => s.stageId));
  let applied = 0;
  for (const t of targets) {
    if (!stages.has(t.stage_id)) { report.warn("Meta de tempo de etapa desconhecida (não migrada)", String(t.stage_id)); continue; }
    if (t.meta_dias < 1 || t.meta_dias > 365) { report.warn("Meta de tempo fora de 1–365 dias (não migrada)", `${t.stage_id}: ${t.meta_dias}`); continue; }
    await db.pipedriveStage.update({ where: { stageId: t.stage_id }, data: { targetDays: t.meta_dias } });
    applied++;
  }
  report.count("Metas de tempo por etapa", applied);

  return { sectorIds: ids, sizeByLabel };
}
