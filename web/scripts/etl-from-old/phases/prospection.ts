import { randomUUID } from "node:crypto";
import { chunked, type Source, type Target } from "../lib/db";
import type { Report } from "../lib/report";
import type { People } from "./people";
import type { Config } from "./config";
import type { Time } from "./time";
import { genderOf, latestBy, localYmd } from "../lib/transforms";
import { approachStateOf, archiveIfHackathon, cadenceStartOf, middayAt, responseOf, startWaitingWithCompany, touchesOf, type OldContact } from "../lib/prospection";
import { cleanCompanyName, companyNameKey } from "../../../src/lib/outbound/company-name";
import { personNameKey } from "../../../src/lib/outbound/linkedin";
import type { StepDef } from "../../../src/lib/outbound/cadence";
import type { Prisma } from "../../../src/generated/prisma/client";

// Phase 4 (mapping.md "Prospecção"): companies → company + company_prospection (same id);
// contacts → contact + approach (same id) + touch + contact_response + resumption.
// User decisions 2026-12-07: a contact without company_id whose typed name is not a known company
// gets a company in "Não classificado" WITHOUT a prospection (typed names never locked a company in
// the old app); undated old replies are positive on the last send; open approaches of a closed
// hackathon are closed (the old app archived them). lastActivityAt is provisional (C2d recomputes it).

type OldCompany = { id: string; user_id: string; name: string; gender: string; sector_id: string; subsector_id: string | null; porte: string | null; week_start: string; period_id: string | null; created_at: Date; updated_at: Date };
type OldContactRow = {
  id: string; user_id: string; name: string; headline: string; company: string; company_gender: string; company_id: string | null; phone: string;
  job_title: string; persona: string | null; sem_whatsapp: boolean; period_id: string | null; status: string; created_at: Date; updated_at: Date;
  connected_at: string | null; step1_date: string | null; sent: (string | null)[];
  respondeu_em: Date | null; resposta_tipo: string | null; resposta_etapa: number | null; resposta_modelo: string | null;
  lead_em: string | null; at_marcada_em: string | null; proposta_em: string | null; aprovacao_em: string | null; vendido_em: string | null;
  retomar_em: string | null; retomar_motivo: string | null; retomada_marcada_em: Date | null; retomado_em: Date | null;
};

const day = (ymd: string) => new Date(`${ymd}T00:00:00Z`);
const UNCLASSIFIED = "Não classificado";
export async function loadProspection(src: Source, db: Target, report: Report, people: People, config: Config, time: Time) {
  const weeks = await db.week.findMany({ select: { id: true, cycleId: true, startsOn: true, endsOn: true } });
  const ymd = (d: Date) => d.toISOString().slice(0, 10);
  const weekOf = (cycleId: string, on: string) => weeks.find((w) => w.cycleId === cycleId && ymd(w.startsOn) <= on && on <= ymd(w.endsOn))?.id ?? null;
  const parentOf = new Map((await db.sector.findMany({ select: { id: true, parentId: true } })).map((s) => [s.id, s.parentId]));

  // ── companies: one per nameKey; the most recently edited row wins on sector/size/gender
  const oldCompanies = await src.rows<OldCompany>(`SELECT id::text, user_id::text, name, gender, sector_id::text, subsector_id::text, porte,
    week_start::text AS week_start, period_id::text, created_at, updated_at FROM public.companies`);
  const companyByKey = new Map<string, { id: string; name: string; nameKey: string }>();
  for (const [key, rows] of Map.groupBy(oldCompanies, (c) => companyNameKey(c.name))) {
    const { kept: [win] } = latestBy(rows, () => "k", (r) => r.updated_at);
    // a subsector stored as the sector → split into parent + subsector
    let sectorId = win.sector_id, subsectorId = win.subsector_id;
    const parent = parentOf.get(sectorId);
    if (parent) { subsectorId = sectorId; sectorId = parent; }
    if (subsectorId && parentOf.get(subsectorId) !== sectorId) { report.warn("Empresa com subsetor de outro setor (subsetor removido)", win.name); subsectorId = null; }
    const sizeId = win.porte ? config.sizeByLabel.get(win.porte.trim()) ?? null : null;
    if (rows.length > 1) {
      const diverge = (f: (r: OldCompany) => unknown) => new Set(rows.map(f)).size > 1;
      const what = [diverge((r) => r.sector_id) && "setor", diverge((r) => r.subsector_id) && "subsetor", diverge((r) => r.porte) && "porte"].filter(Boolean);
      report.warn("Empresas juntadas pelo nome (uma empresa, várias prospecções)", `${win.name}: ${rows.length} registros${what.length ? `; divergem: ${what.join(", ")} (ficou o mais recente)` : ""}`);
    }
    const company = await db.company.create({ data: {
      name: cleanCompanyName(win.name), nameKey: key, gender: genderOf(win.gender), sectorId, subsectorId, sizeId,
      createdAt: rows.reduce((m, r) => (r.created_at < m ? r.created_at : m), win.created_at), updatedAt: win.updated_at,
    }, select: { id: true, name: true, nameKey: true } });
    companyByKey.set(key, company);
  }

  const prospections: Prisma.CompanyProspectionCreateManyInput[] = [];
  const prospectionOf = new Map<string, string>(); // companyId|memberId → prospection id (latest)
  const oldCompanyId = new Map<string, string>(); // old companies.id → company.id
  for (const c of oldCompanies) {
    const company = companyByKey.get(companyNameKey(c.name))!;
    oldCompanyId.set(c.id, company.id);
    if (!people.ids.has(c.user_id)) { report.warn("Empresa de hunter sem pessoa (prospecção não migrada)", `${c.name}: ${c.user_id}`); continue; }
    const cycleId = c.period_id ? time.cycleOf.get(c.period_id) : undefined;
    prospections.push({ id: c.id, companyId: company.id, memberId: c.user_id, weekId: cycleId ? weekOf(cycleId, c.week_start) : null,
      prospectedOn: day(c.week_start), lastActivityAt: c.updated_at, createdAt: c.created_at });
    prospectionOf.set(`${company.id}|${c.user_id}`, c.id);
  }

  // ── contacts
  const rows = await src.rows<OldContactRow>(`SELECT id::text, user_id::text, name, headline, company, company_gender, company_id::text, phone, job_title,
    persona, sem_whatsapp, period_id::text, status, created_at, updated_at, connected_at::text, step1_date::text,
    ARRAY[sent1_at::text, sent2_at::text, sent3_at::text, sent4_at::text, sent5_at::text] AS sent,
    respondeu_em, resposta_tipo, resposta_etapa::int AS resposta_etapa, resposta_modelo, lead_em::text, at_marcada_em::text,
    proposta_em::text, aprovacao_em::text, vendido_em::text, retomar_em::text, retomar_motivo, retomada_marcada_em, retomado_em
    FROM public.contacts ORDER BY created_at`);
  const atContacts = new Set((await src.rows<{ contact_id: string }>(`SELECT DISTINCT contact_id::text FROM public.ats WHERE contact_id IS NOT NULL`)).map((r) => r.contact_id));

  // typed company names without company_id: a known company, else a new one in "Não classificado"
  let unclassifiedId: string | null = null;
  const unclassified = async () => unclassifiedId ??= (await db.sector.create({ data: { name: UNCLASSIFIED, parentId: null, sort: 999, active: true } })).id;
  const oldKeys = new Set(companyByKey.keys());
  let created = 0, linked = 0, sameTyped = 0, noCompany = 0;
  const companyOfRow = new Map<string, string | null>();
  for (const r of rows) {
    if (r.company_id && oldCompanyId.has(r.company_id)) { companyOfRow.set(r.id, oldCompanyId.get(r.company_id)!); continue; }
    if (r.company_id) report.warn("Contato com company_id inexistente (tratado pelo nome digitado)", r.id);
    const name = cleanCompanyName(r.company ?? "");
    const key = name ? companyNameKey(name) : "";
    if (!key) { companyOfRow.set(r.id, null); noCompany++; continue; }
    let company = companyByKey.get(key);
    if (company && oldKeys.has(key)) linked++;
    else if (company) sameTyped++;
    else {
      company = await db.company.create({ data: { name, nameKey: key, gender: genderOf(r.company_gender), sectorId: await unclassified() }, select: { id: true, name: true, nameKey: true } });
      companyByKey.set(key, company);
      created++;
      report.warn("Empresa criada do nome digitado no contato (setor Não classificado: o LO classifica)", company.name);
    }
    companyOfRow.set(r.id, company.id);
  }
  report.count("Contatos sem company_id ligados a uma empresa do app antigo pelo nome", linked);
  report.count("Contatos sem company_id ligados a uma empresa criada do mesmo nome digitado", sameTyped);
  report.count("Empresas criadas do nome digitado (Não classificado)", created);
  report.count("Contatos sem empresa (nome vazio)", noCompany);

  const [steps, holidayRows, personas, templates] = await Promise.all([
    db.cadenceStep.findMany({ orderBy: { step: "asc" } }),
    db.holiday.findMany({ select: { date: true } }),
    db.persona.findMany({ select: { id: true, code: true } }),
    db.messageTemplate.findMany({ select: { id: true, code: true, active: true, version: true } }),
  ]);
  const stepDefs: StepDef[] = steps.map((s) => ({ step: s.step, label: s.label, channel: s.channel, offsetBusinessDays: s.offsetBusinessDays, active: s.active }));
  const holidays = new Set(holidayRows.map((h) => ymd(h.date)));
  const personaOf = new Map(personas.map((p) => [p.code, p.id]));
  const templateOf = new Map<string, string>();
  for (const t of [...templates].sort((a, b) => Number(a.active) - Number(b.active) || a.version - b.version)) templateOf.set(t.code, t.id); // active (else latest) wins

  const contacts: Prisma.ContactCreateManyInput[] = [];
  const contactByKey = new Map<string, string>(); // companyId|nameKey → contact id
  const approaches: Prisma.ApproachCreateManyInput[] = [];
  const touches: Prisma.TouchCreateManyInput[] = [];
  const responses: Prisma.ContactResponseCreateManyInput[] = [];
  const resumptions: Prisma.ResumptionCreateManyInput[] = [];
  const perCycle = new Map<string, { approaches: number; touches: number; responses: number }>();
  let skippedGaps = 0, reused = 0, archivedCount = 0, startedWaiting = 0;
  const loadDay = localYmd(new Date());
  // closed hackathons → when they closed (old `hackathonPeriods`)
  const archivedUntil = new Map((await db.cycle.findMany({ where: { kind: "HACKATHON", status: "CLOSED", closedAt: { not: null } }, select: { id: true, closedAt: true } }))
    .map((c) => [c.id, c.closedAt!]));

  for (const r of rows) {
    if (!people.ids.has(r.user_id)) { report.warn("Contato de hunter sem pessoa (não migrado)", r.id); continue; }
    const createdOn = localYmd(r.created_at);
    let cycleId = r.period_id ? time.cycleOf.get(r.period_id) : undefined;
    if (!cycleId) {
      const c = await db.cycle.findFirst({ where: { startsOn: { lte: day(createdOn) }, OR: [{ endsOn: null }, { endsOn: { gte: day(createdOn) } }] }, select: { id: true } });
      if (!c) { report.warn("Contato sem ciclo (não migrado)", r.id); continue; }
      cycleId = c.id;
      report.warn("Contato sem period_id (ciclo pela data de importação)", r.id);
    }

    // contact: reused by name + company (B6) only when there is a company
    const companyId = companyOfRow.get(r.id) ?? null;
    const nameKey = personNameKey(r.name);
    const ck = companyId ? `${companyId}|${nameKey}` : null;
    let contactId = ck ? contactByKey.get(ck) : undefined;
    if (contactId) reused++;
    else {
      contactId = randomUUID();
      const personaId = r.persona ? personaOf.get(r.persona) ?? null : null;
      if (r.persona && !personaId) report.warn("Persona desconhecida (contato sem persona)", `${r.id}: ${r.persona}`);
      contacts.push({ id: contactId, name: r.name.trim(), nameKey, companyId, jobTitle: r.job_title ?? "", headline: r.headline ?? "",
        phone: r.phone?.trim() || null, noWhatsapp: r.sem_whatsapp, personaId, personaSuggestedId: personaId, createdAt: r.created_at, updatedAt: r.updated_at });
      if (ck) contactByKey.set(ck, contactId);
    }

    const old: OldContact = {
      status: r.status, sent: r.sent, step1Date: r.step1_date, semWhatsapp: r.sem_whatsapp,
      respondeuOn: r.respondeu_em ? localYmd(r.respondeu_em) : null, respostaTipo: r.resposta_tipo, respostaEtapa: r.resposta_etapa,
      leadOn: r.lead_em, atOn: r.at_marcada_em, hasAtRow: atContacts.has(r.id), updatedOn: localYmd(r.updated_at),
    };
    const base = approachStateOf(old);
    for (const f of base.flags) report.warn(`Abordagem: ${f}`, r.id);
    const oldStart = cadenceStartOf(old);
    if (base.status === "IN_CADENCE" && !oldStart) report.warn("Em cadência sem data de início (fica sem próximo toque)", r.id);

    // the hunter's own prospection of the company, if the old companies table had one
    const prospectionId = companyId ? prospectionOf.get(`${companyId}|${r.user_id}`) ?? null : null;
    const hackClosedAt = archivedUntil.get(cycleId);
    const archived = !!hackClosedAt && r.created_at <= hackClosedAt;
    const archivedState = archiveIfHackathon(base, archived);
    if (archivedState !== base) archivedCount++;
    const ready = startWaitingWithCompany(archivedState, oldStart, !!prospectionId, loadDay);
    if (ready.start !== oldStart) startedWaiting++;
    const state = ready.state;
    const start = ready.start;
    const closed = state.closeReason !== null;
    approaches.push({
      id: r.id, contactId, memberId: r.user_id, cycleId, weekId: weekOf(cycleId, createdOn), companyProspectionId: prospectionId,
      status: state.status, currentRound: 1, connectedOn: r.connected_at ? day(r.connected_at) : null,
      cadenceStartOn: start ? day(start) : null,
      closedAt: closed ? (archivedState !== base ? hackClosedAt! : r.updated_at) : null, closeReason: state.closeReason, importedAt: r.created_at, updatedAt: r.updated_at,
    });

    const t = touchesOf(old, stepDefs, holidays);
    skippedGaps += t.skippedGaps;
    const resp = responseOf(old);
    const respTemplate = r.resposta_modelo ? templateOf.get(r.resposta_modelo.trim()) ?? null : null;
    if (r.resposta_modelo && !respTemplate) report.warn("Modelo da resposta não encontrado (toque sem modelo)", `${r.id}: ${r.resposta_modelo}`);
    for (const x of t.touches) {
      touches.push({ approachId: r.id, round: 1, step: x.step, channel: x.channel, plannedOn: day(x.plannedOn),
        sentAt: x.sentOn ? middayAt(x.sentOn) : null, sentOn: x.sentOn ? day(x.sentOn) : null, isLate: x.isLate, skipped: x.skipped,
        templateId: resp && x.step === resp.originStep ? respTemplate : null, createdAt: x.sentOn ? middayAt(x.sentOn) : r.updated_at });
    }
    if (resp) {
      responses.push({ approachId: r.id, round: 1, kind: resp.kind, respondedOn: day(resp.respondedOn), originStep: resp.originStep, registeredAt: r.respondeu_em ?? r.updated_at });
      if (resp.source !== "respondeu_em") report.warn(`Resposta sem data no app antigo (data de: ${resp.source}; ${resp.kind === "POSITIVE" ? "positiva" : "negativa"})`, r.id);
      if (!r.resposta_tipo && resp.source !== "lead_em" && resp.source !== "at") report.warn("Resposta sem tipo (ficou positiva)", r.id);
    }
    if (r.proposta_em || r.aprovacao_em || r.vendido_em) report.warn("Proposta/aprovação/venda no app antigo (a verdade agora é o Pipedrive; conferir no C2c)", r.id);
    if (r.retomar_em) {
      resumptions.push({ approachId: r.id, resumeOn: day(r.retomar_em), reason: r.retomar_motivo, createdAt: r.retomada_marcada_em ?? r.updated_at, resumedAt: r.retomado_em });
    }
    const pc = perCycle.get(cycleId) ?? { approaches: 0, touches: 0, responses: 0 };
    pc.approaches++; pc.touches += t.touches.filter((x) => x.sentOn).length; pc.responses += resp ? 1 : 0;
    perCycle.set(cycleId, pc);
  }

  await chunked(prospections, (data) => db.companyProspection.createMany({ data }));
  await chunked(contacts, (data) => db.contact.createMany({ data }));
  await chunked(approaches, (data) => db.approach.createMany({ data }));
  await chunked(touches, (data) => db.touch.createMany({ data }));
  await chunked(responses, (data) => db.contactResponse.createMany({ data }));
  await chunked(resumptions, (data) => db.resumption.createMany({ data }));

  report.count("Empresas (company)", companyByKey.size);
  report.count("Prospecções (company_prospection)", prospections.length);
  report.count("Contatos (contact)", contacts.length);
  report.count("  contatos reaproveitados (mesmo nome + empresa)", reused);
  report.count("Abordagens (approach)", approaches.length);
  report.count("Toques (touch)", touches.length);
  report.count("  pulados (passo vazio antes de um enviado)", skippedGaps);
  report.count("Respostas (contact_response)", responses.length);
  report.count("Retomadas (resumption)", resumptions.length);
  report.count("Abordagens abertas de hackathon encerrado (encerradas, como o arquivo do app antigo)", archivedCount);
  report.count("Aguardando com empresa do hunter (cadência começa no dia da carga, como a fila do LinkedIn 1 do app antigo)", startedWaiting);
  const cycles = new Map((await db.cycle.findMany({ select: { id: true, code: true } })).map((c) => [c.id, c.code]));
  for (const [id, n] of perCycle) report.note(`${cycles.get(id)}: ${n.approaches} abordagens, ${n.touches} toques enviados, ${n.responses} respostas.`);
  report.note("isLate usa a cadência global nova: os 18 hunters com intervalos próprios no app antigo terão atrasos diferentes (esperado, não é erro).");
}
