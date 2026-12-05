// Testa as migrations reais (init + integridade) num Postgres 17 em memória (PGlite).
// Uso (numa pasta temporária fora do repo, com a cópia deste arquivo):
//   npm i @electric-sql/pglite@0.3
//   cat web/prisma/migrations/*/migration.sql > /tmp/all.sql   (em ordem: init, integrity, persona_rule…)
//   node integrity.check.mjs /tmp/all.sql /dev/null
import { PGlite } from "@electric-sql/pglite";
import { btree_gist } from "@electric-sql/pglite/contrib/btree_gist";
import { readFileSync } from "node:fs";
const [schemaPath, integrityPath] = process.argv.slice(2);
const db = new PGlite({ extensions: { btree_gist } });
await db.exec("CREATE ROLE anon; CREATE ROLE authenticated;");
await db.exec(readFileSync(schemaPath, "utf8"));
await db.exec(readFileSync(integrityPath, "utf8"));
console.log("✓ schema + integrity aplicados");
let pass = 0, fail = 0;
async function expectFail(name, sql) {
  try { await db.exec("BEGIN;" + sql + ";ROLLBACK;"); console.log("✗ deveria falhar:", name); fail++; }
  catch (e) { await db.exec("ROLLBACK").catch(()=>{}); console.log("✓ bloqueou:", name, "—", e.message.split("\n")[0].slice(0,80)); pass++; }
}
async function expectOk(name, sql) {
  try { await db.exec("BEGIN;" + sql + ";ROLLBACK;"); console.log("✓ aceitou:", name); pass++; }
  catch (e) { await db.exec("ROLLBACK").catch(()=>{}); console.log("✗ deveria aceitar:", name, "—", e.message.split("\n")[0]); fail++; }
}
const U = (n) => `'00000000-0000-0000-0000-${String(n).padStart(12,"0")}'`;
const base = `
INSERT INTO "sector"(id,name,"updatedAt") VALUES (${U(1)},'Saúde',now()),(${U(2)},'Varejo',now());
INSERT INTO "sector"(id,name,"parentId","updatedAt") VALUES (${U(3)},'Hospitais',${U(1)},now());
INSERT INTO "member"(id,email,"displayName","updatedAt") VALUES (${U(10)},'a@polijunior.com.br','A',now());
INSERT INTO "cycle"(id,code,name,kind,"startsOn","updatedAt") VALUES (${U(20)},'26.2','26.2','CYCLE','2026-08-01',now());
INSERT INTO "cadence_step"(step,label,channel,"offsetBusinessDays","updatedAt") VALUES (1,'LinkedIn 1','LINKEDIN',0,now());
INSERT INTO "company"(id,name,"nameKey","sectorId","updatedAt") VALUES (${U(30)},'Acme','acme',${U(1)},now());
INSERT INTO "contact"(id,name,"nameKey","companyId","updatedAt") VALUES (${U(40)},'Ana','ana',${U(30)},now());
INSERT INTO "approach"(id,"contactId","memberId","cycleId","updatedAt") VALUES (${U(50)},${U(40)},${U(10)},${U(20)},now());
`;
await db.exec(base);
await expectOk("subsetor válido na empresa", `INSERT INTO "company"(id,name,"nameKey","sectorId","subsectorId","updatedAt") VALUES (${U(31)},'B','b',${U(1)},${U(3)},now())`);
await expectFail("subsetor de outro setor", `INSERT INTO "company"(id,name,"nameKey","sectorId","subsectorId","updatedAt") VALUES (${U(31)},'B','b',${U(2)},${U(3)},now())`);
await expectFail("subsetor usado como setor", `INSERT INTO "company"(id,name,"nameKey","sectorId","updatedAt") VALUES (${U(31)},'B','b',${U(3)},now())`);
await expectFail("3º nível de setor", `INSERT INTO "sector"(id,name,"parentId","updatedAt") VALUES (${U(4)},'X',${U(3)},now())`);
await expectFail("setor 1º nível duplicado (NULLS NOT DISTINCT)", `INSERT INTO "sector"(id,name,"updatedAt") VALUES (${U(5)},'Saúde',now())`);
await expectFail("empresa com mesmo nameKey", `INSERT INTO "company"(id,name,"nameKey","sectorId","updatedAt") VALUES (${U(32)},'ACME','acme',${U(1)},now())`);
await expectFail("dois ciclos ativos", `UPDATE "cycle" SET status='ACTIVE'; INSERT INTO "cycle"(id,code,name,kind,status,"startsOn","updatedAt") VALUES (${U(21)},'27.0','27.0','CYCLE','ACTIVE','2027-01-01',now())`);
await expectFail("ciclo + hackathon ativos juntos", `UPDATE "cycle" SET status='ACTIVE'; INSERT INTO "cycle"(id,code,name,kind,status,"startsOn","updatedAt") VALUES (${U(21)},'H','H','HACKATHON','ACTIVE','2027-01-01',now())`);
await expectFail("períodos com datas sobrepostas", `UPDATE "cycle" SET "endsOn"='2026-11-30'; INSERT INTO "cycle"(id,code,name,kind,"startsOn","endsOn","updatedAt") VALUES (${U(21)},'H','H','HACKATHON','2026-11-15','2026-12-05',now())`);
await expectOk("hackathon depois do ciclo", `UPDATE "cycle" SET "endsOn"='2026-11-30'; INSERT INTO "cycle"(id,code,name,kind,"startsOn","endsOn","updatedAt") VALUES (${U(21)},'H','H','HACKATHON','2026-12-01','2026-12-10',now())`);
await expectOk("rodada 2 repete o passo 1", `INSERT INTO "touch"(id,"approachId",round,step,channel,"plannedOn","sentAt","sentOn") VALUES (${U(71)},${U(50)},1,1,'LINKEDIN','2026-08-03',now(),'2026-08-03'),(${U(72)},${U(50)},2,1,'LINKEDIN','2026-10-01',now(),'2026-10-01')`);
await expectFail("mesmo passo duas vezes na mesma rodada", `INSERT INTO "touch"(id,"approachId",round,step,channel,"plannedOn","sentAt","sentOn") VALUES (${U(71)},${U(50)},1,1,'LINKEDIN','2026-08-03',now(),'2026-08-03'),(${U(72)},${U(50)},1,1,'LINKEDIN','2026-08-04',now(),'2026-08-04')`);
await expectOk("uma resposta por rodada", `INSERT INTO "contact_response"(id,"approachId",round,kind,"respondedOn") VALUES (${U(73)},${U(50)},1,'NEGATIVE','2026-08-05'),(${U(74)},${U(50)},2,'POSITIVE','2026-10-03')`);
await expectFail("duas respostas na mesma rodada", `INSERT INTO "contact_response"(id,"approachId",round,kind,"respondedOn") VALUES (${U(73)},${U(50)},1,'NEGATIVE','2026-08-05'),(${U(74)},${U(50)},1,'POSITIVE','2026-08-06')`);
await expectFail("rodada 0", `INSERT INTO "touch"(id,"approachId",round,step,channel,"plannedOn","sentAt","sentOn") VALUES (${U(71)},${U(50)},0,1,'LINKEDIN','2026-08-03',now(),'2026-08-03')`);
await expectFail("semanas sobrepostas no ciclo", `INSERT INTO "week"(id,"cycleId",number,"startsOn","endsOn","updatedAt") VALUES (${U(60)},${U(20)},1,'2026-08-03','2026-08-09',now()),(${U(61)},${U(20)},2,'2026-08-09','2026-08-16',now())`);
await expectOk("semanas consecutivas", `INSERT INTO "week"(id,"cycleId",number,"startsOn","endsOn","updatedAt") VALUES (${U(60)},${U(20)},1,'2026-08-03','2026-08-09',now()),(${U(61)},${U(20)},2,'2026-08-10','2026-08-16',now())`);
await expectFail("toque pulado com envio", `INSERT INTO "touch"(id,"approachId",step,channel,"plannedOn","sentAt","sentOn",skipped) VALUES (${U(70)},${U(50)},1,'WHATSAPP','2026-08-03',now(),'2026-08-03',true)`);
await expectFail("toque feito sem envio", `INSERT INTO "touch"(id,"approachId",step,channel,"plannedOn") VALUES (${U(70)},${U(50)},1,'LINKEDIN','2026-08-03')`);
await expectFail("resultado de ligação em LinkedIn", `INSERT INTO "touch"(id,"approachId",step,channel,"plannedOn","sentAt","sentOn","callOutcome") VALUES (${U(70)},${U(50)},1,'LINKEDIN','2026-08-03',now(),'2026-08-03','ANSWERED')`);
await expectFail("abordagem encerrada sem motivo", `UPDATE "approach" SET "closedAt"=now()`);
await expectFail("dois textos ativos p/ mesmo passo padrão", `INSERT INTO "message_template"(id,code,step,body) VALUES (${U(80)},'IN01',1,'x'),(${U(81)},'IN01b',1,'y')`);
await expectOk("texto novo ativo + antigo inativo", `INSERT INTO "message_template"(id,code,step,body,active) VALUES (${U(80)},'IN01',1,'x',false),(${U(81)},'IN01',1,'y',true)`.replace("'IN01',1,'y'","'IN01b',1,'y'"));
const res = `INSERT INTO "resumption"(id,"approachId","resumeOn","resumedAt") VALUES`;
await expectOk("uma retomada pendente + uma resolvida", `${res} (${U(75)},${U(50)},'2026-09-01',now()),(${U(76)},${U(50)},'2026-10-01',NULL)`);
await expectFail("duas retomadas pendentes na mesma abordagem", `${res} (${U(75)},${U(50)},'2026-09-01',NULL),(${U(76)},${U(50)},'2026-10-01',NULL)`);
await expectOk("encerrada pelo hunter (CLOSED_BY_HUNTER)", `UPDATE "approach" SET status='DONE', "closedAt"=now(), "closeReason"='CLOSED_BY_HUNTER'`);
const at = `INSERT INTO "at"(id,"bookedAt","scheduledOriginal","scheduledCurrent","prospectNameRaw","companyNameRaw",origin,"updatedAt"`;
await expectOk("AT na fila sem hunter", `${at}) VALUES (${U(90)},now(),now(),now(),'Ana','Acme','SKILL',now())`);
await expectFail("AT com abordagem e sem hunter", `${at},"approachId") VALUES (${U(90)},now(),now(),now(),'Ana','Acme','SKILL',now(),${U(50)})`);
await expectFail("AT conciliada sem abordagem", `${at},"hunterId","reconciledAt") VALUES (${U(90)},now(),now(),now(),'Ana','Acme','SKILL',now(),${U(10)},now())`);
await expectFail("at_event é append-only (UPDATE)", `${at},"hunterId") VALUES (${U(90)},now(),now(),now(),'Ana','Acme','SKILL',now(),${U(10)}); INSERT INTO "at_event"(id,"atId",type,"occurredAt","newScheduledFor",origin) VALUES (${U(91)},${U(90)},'BOOKED',now(),now(),'SKILL'); UPDATE "at_event" SET reason='x'`);
await expectFail("evento BOOKED sem horário", `${at},"hunterId") VALUES (${U(90)},now(),now(),now(),'Ana','Acme','SKILL',now(),${U(10)}); INSERT INTO "at_event"(id,"atId",type,"occurredAt",origin) VALUES (${U(91)},${U(90)},'BOOKED',now(),'SKILL')`);
await expectFail("org_config com id 2", `INSERT INTO "org_config"(id,"orgName","updatedAt") VALUES (2,'x',now())`);
await expectFail("regra de pontuação padrão duplicada", `INSERT INTO "scoring_rule"(id,event,points) VALUES (${U(95)},'AT_DONE',3),(${U(96)},'AT_DONE',2)`);
const rls = await db.query(`SELECT count(*)::int n FROM pg_tables WHERE schemaname='public' AND NOT rowsecurity`);
console.log(rls.rows[0].n === 0 ? "✓ RLS ligado em todas as tabelas" : `✗ ${rls.rows[0].n} tabelas sem RLS`); rls.rows[0].n===0?pass++:fail++;
const g = await db.query(`SELECT count(*)::int n FROM information_schema.role_table_grants WHERE grantee IN ('anon','authenticated') AND table_schema='public'`);
console.log(g.rows[0].n === 0 ? "✓ anon/authenticated sem grants" : `✗ ${g.rows[0].n} grants restantes`); g.rows[0].n===0?pass++:fail++;
console.log(`\n${pass} ok, ${fail} falhas`); process.exit(fail ? 1 : 0);
