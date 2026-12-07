import type { Source, Target } from "../lib/db";
import type { Report } from "../lib/report";
import type { Time } from "./time";
import { localYmd } from "../lib/transforms";
import { countDiffs, roundFinished, ZERO, type Counts } from "../lib/finish";
import type { StepDef, TouchFact } from "../../../src/lib/outbound/cadence";

// Phase 7 (mapping.md step 8 and the report's item 9): recompute the caches (approach.status of
// finished cadences, company_prospection.lastActivityAt), compare old and new counts per cycle and
// hunter, and relink members to the logins kept by the wipe (Better Auth `user`, by e-mail).

const ymd = (d: Date) => d.toISOString().slice(0, 10);

async function closeFinishedCadences(db: Target, report: Report) {
  const [steps, holidayRows, open] = await Promise.all([
    db.cadenceStep.findMany({ orderBy: { step: "asc" } }),
    db.holiday.findMany({ select: { date: true } }),
    db.approach.findMany({
      where: { status: "IN_CADENCE" },
      select: { id: true, currentRound: true, cadenceStartOn: true, contact: { select: { noWhatsapp: true } }, touches: { select: { step: true, round: true, sentOn: true, sentAt: true } } },
    }),
  ]);
  const stepDefs: StepDef[] = steps.map((s) => ({ step: s.step, label: s.label, channel: s.channel, offsetBusinessDays: s.offsetBusinessDays, active: s.active }));
  const holidays = new Set(holidayRows.map((h) => ymd(h.date)));
  const today = localYmd(new Date());
  let closed = 0;
  for (const a of open) {
    if (a.currentRound !== 1 || !a.cadenceStartOn) continue; // resumed rounds stay as the app left them
    const facts: TouchFact[] = a.touches.filter((t) => t.round === 1).map((t) => ({ step: t.step, round: 1, sentOn: t.sentOn ? ymd(t.sentOn) : null, skipped: !t.sentOn, skippedOn: null }));
    if (!roundFinished(stepDefs, facts, ymd(a.cadenceStartOn), a.contact.noWhatsapp, today, holidays)) continue;
    const last = a.touches.map((t) => t.sentAt).filter((d): d is Date => !!d).sort((x, y) => y.getTime() - x.getTime())[0] ?? new Date();
    await db.approach.update({ where: { id: a.id }, data: { status: "DONE", closeReason: "CADENCE_FINISHED", closedAt: last } });
    closed++;
  }
  report.count("Cadências terminadas em 'em_cadencia' (agora DONE/CADENCE_FINISHED)", closed);
}

/** The latest activity of each prospection: its creation, an import, a send, a reply or an AT booked. */
async function refreshLastActivity(db: Target, report: Report) {
  const n = await db.$executeRawUnsafe(`
    UPDATE company_prospection cp SET "lastActivityAt" = GREATEST(cp."createdAt",
      (SELECT max(a."importedAt") FROM approach a WHERE a."companyProspectionId" = cp.id),
      (SELECT max(t."sentAt") FROM touch t JOIN approach a ON a.id = t."approachId" WHERE a."companyProspectionId" = cp.id),
      (SELECT max(r."registeredAt") FROM contact_response r JOIN approach a ON a.id = r."approachId" WHERE a."companyProspectionId" = cp.id),
      (SELECT max(x."bookedAt") FROM at x JOIN approach a ON a.id = x."approachId" WHERE a."companyProspectionId" = cp.id))`);
  report.count("Prospecções com lastActivityAt recalculado", n);
}

type OldRow = { period_id: string | null; user_id: string; created_at: Date; sends: number; replied: boolean; booked: boolean };

async function compare(src: Source, db: Target, report: Report, time: Time) {
  const cycles = await db.cycle.findMany({ select: { id: true, code: true, startsOn: true, endsOn: true } });
  const members = new Map((await db.member.findMany({ select: { id: true, displayName: true } })).map((m) => [m.id, m.displayName]));
  const cycleAt = (d: Date) => {
    const day = localYmd(d);
    return cycles.find((c) => ymd(c.startsOn) <= day && (!c.endsOn || ymd(c.endsOn) >= day))?.id ?? "?";
  };
  const add = (m: Map<string, Counts>, key: string, c: Partial<Counts>) => {
    const cur = m.get(key) ?? { ...ZERO };
    for (const [k, v] of Object.entries(c) as [keyof Counts, number][]) cur[k] += v;
    m.set(key, cur);
  };

  const old = new Map<string, Counts>();
  const rows = await src.rows<OldRow>(`SELECT c.period_id::text, c.user_id::text, c.created_at,
      ((c.sent1_at IS NOT NULL)::int + (c.sent2_at IS NOT NULL)::int + (c.sent3_at IS NOT NULL)::int + (c.sent4_at IS NOT NULL)::int + (c.sent5_at IS NOT NULL)::int) AS sends,
      (c.status = 'respondeu' OR c.resposta_tipo IS NOT NULL OR c.respondeu_em IS NOT NULL OR c.lead_em IS NOT NULL) AS replied,
      (c.at_marcada_em IS NOT NULL OR EXISTS (SELECT 1 FROM public.ats a WHERE a.contact_id = c.id)) AS booked
    FROM public.contacts c`);
  for (const r of rows) {
    const cycle = (r.period_id && time.cycleOf.get(r.period_id)) || cycleAt(r.created_at);
    add(old, `${cycle}|${r.user_id}`, { contacts: 1, sends: r.sends, replies: r.replied ? 1 : 0, ats: r.booked ? 1 : 0 });
  }
  for (const a of await src.rows<{ user_id: string; registrada_em: Date }>(`SELECT user_id::text, registrada_em FROM public.ats WHERE contact_id IS NULL`)) {
    add(old, `${cycleAt(a.registrada_em)}|${a.user_id}`, { ats: 1 });
  }

  const now = new Map<string, Counts>();
  const q = (sql: string) => db.$queryRawUnsafe<{ cycle: string; member: string; n: number }[]>(sql);
  const [contacts, sends, replies, ats] = await Promise.all([
    q(`SELECT "cycleId"::text AS cycle, "memberId"::text AS member, count(*)::int AS n FROM approach GROUP BY 1, 2`),
    q(`SELECT a."cycleId"::text AS cycle, a."memberId"::text AS member, count(*)::int AS n FROM touch t JOIN approach a ON a.id = t."approachId" WHERE t."sentAt" IS NOT NULL GROUP BY 1, 2`),
    q(`SELECT a."cycleId"::text AS cycle, a."memberId"::text AS member, count(*)::int AS n FROM contact_response r JOIN approach a ON a.id = r."approachId" GROUP BY 1, 2`),
    q(`SELECT coalesce("cycleId"::text, '?') AS cycle, coalesce("hunterId"::text, '?') AS member, count(*)::int AS n FROM at GROUP BY 1, 2`),
  ]);
  for (const [field, list] of [["contacts", contacts], ["sends", sends], ["replies", replies], ["ats", ats]] as const) {
    for (const r of list) add(now, `${r.cycle}|${r.member}`, { [field]: r.n });
  }

  const code = new Map(cycles.map((c) => [c.id, c.code]));
  const label = (k: string) => { const [c, m] = k.split("|"); return `${code.get(c) ?? c} · ${members.get(m) ?? m}`; };
  for (const line of countDiffs(old, now, label)) report.warn("Contagem antiga → nova diferente (ciclo · hunter)", line);
  const total = (m: Map<string, Counts>, f: keyof Counts) => [...m.values()].reduce((s, c) => s + c[f], 0);
  for (const f of Object.keys(ZERO) as (keyof Counts)[]) { report.count(`Total ${f}, app antigo`, total(old, f)); report.count(`Total ${f}, app novo`, total(now, f)); }
  report.note("Comparação: respostas novas incluem as positivas geradas por AT sem resposta registrada (C2b); ATs novas incluem as IMPORT (C2c). Diferenças só nessas colunas são esperadas.");

  // proposals/approvals/sales: the truth is now the Pipedrive mirror (via the AT's card)
  const pas = await src.rows<{ id: string }>(`SELECT id::text FROM public.contacts WHERE proposta_em IS NOT NULL OR aprovacao_em IS NOT NULL OR vendido_em IS NOT NULL`);
  for (const p of pas) {
    const at = await db.at.findFirst({ where: { approachId: p.id }, select: { pipedriveDealId: true } });
    report.warn("Proposta/aprovação/venda do app antigo", `${p.id}: ${at?.pipedriveDealId ? `card ${at.pipedriveDealId} no espelho` : "sem card no espelho (fica no dump)"}`);
  }
}

/** Members ↔ logins kept by the wipe, by e-mail. Logins without a member get one at their next sign-in. */
async function relinkLogins(db: Target, report: Report) {
  const n = await db.$executeRawUnsafe(`UPDATE member m SET "userId" = u.id FROM "user" u WHERE lower(u.email) = m.email AND m."userId" IS NULL`);
  const orphans = await db.$queryRawUnsafe<{ email: string }[]>(`SELECT u.email FROM "user" u WHERE NOT EXISTS (SELECT 1 FROM member m WHERE m."userId" = u.id)`);
  for (const o of orphans) report.warn("Login sem pessoa (ganha uma sem papéis no próximo acesso)", o.email);
  report.count("Logins religados às pessoas", n);
}

export async function finish(src: Source, db: Target, report: Report, time: Time) {
  await closeFinishedCadences(db, report);
  await refreshLastActivity(db, report);
  await compare(src, db, report, time);
  await relinkLogins(db, report);
}
