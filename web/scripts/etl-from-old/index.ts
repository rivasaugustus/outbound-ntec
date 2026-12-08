// C2: loads the old app's data (local restore `outbound_old`, made by backup.ts) into the new schema.
//   pnpm exec tsx scripts/etl-from-old/index.ts              into DIRECT_URL of web/.env.dev (local only)
//   pnpm exec tsx scripts/etl-from-old/index.ts --cutover    the real switch (C3): allows a remote target
// Re-runnable: every run wipes the domain tables of the target first (logins are kept). Never touches
// the old app: it reads only the local restore. The ⚠ report goes to ~/Documents/outbound-backups.
import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { assertSafeTarget, BACKUP_DIR, describeUrl, isLocal, loadEnv } from "./lib/env";
import { sourceClient, targetClient } from "./lib/db";
import { createReport } from "./lib/report";
import { parseRoleOverrides } from "./lib/transforms";
import { wipe } from "./phases/wipe";
import { seedDefaults } from "./phases/seed";
import { loadPeople } from "./phases/people";
import { loadConfig } from "./phases/config";
import { loadTime } from "./phases/time";
import { loadProspection } from "./phases/prospection";
import { loadAts } from "./phases/ats";
import { loadSnapshots } from "./phases/snapshots";
import { finish } from "./phases/finish";

async function main() {
  const cutover = process.argv.includes("--cutover");
  const env = loadEnv();
  assertSafeTarget(env.targetUrl, cutover);
  if (!isLocal(env.sourceUrl)) throw new Error(`A origem ${describeUrl(env.sourceUrl)} precisa ser a restauração local (rode backup.ts).`);
  const overrides = parseRoleOverrides(env.roleOverrides);

  console.log(`Origem: ${describeUrl(env.sourceUrl)}  →  Destino: ${describeUrl(env.targetUrl)}`);
  const src = sourceClient(env.sourceUrl);
  const db = targetClient(env.targetUrl);
  const report = createReport();
  report.note(`Origem ${describeUrl(env.sourceUrl)}, destino ${describeUrl(env.targetUrl)}${cutover ? " (virada)" : ""}.`);
  try {
    console.log("0. Limpando o destino e carregando os padrões");
    const wiped = await wipe(db);
    report.note(`${wiped.length} tabelas limpas antes da carga.`);
    await seedDefaults(db);

    console.log("1. Pessoas");
    const people = await loadPeople(src, db, report);
    console.log("2. Configuração");
    const config = await loadConfig(src, db, report);
    console.log("3. Tempo");
    const time = await loadTime(src, db, report, people, overrides);
    console.log("4. Prospecção");
    await loadProspection(src, db, report, people, config, time);
    console.log("5. ATs e espelho do Pipedrive");
    await loadAts(src, db, report, people);
    console.log("6. Snapshots");
    await loadSnapshots(src, db, report, people, time);
    console.log("7. Caches, comparação e logins");
    await finish(src, db, report, time);
  } finally {
    const file = report.write();
    console.log(`Relatório: ${file}`);
    await Promise.all([src.close(), db.$disconnect()]);
  }
}

// Errors (Prisma's above all) can quote whole rows with personal data: the full text goes to a
// private file next to the report, the console gets only the last line.
main().catch((e) => {
  const full = e instanceof Error ? `${e.name}: ${e.message}\n${e.stack ?? ""}` : String(e);
  const file = join(BACKUP_DIR, "etl-last-error.log");
  mkdirSync(BACKUP_DIR, { recursive: true, mode: 0o700 });
  writeFileSync(file, full, { mode: 0o600 });
  const last = (e instanceof Error ? e.message : String(e)).trim().split("\n").filter(Boolean).pop();
  console.error(`Erro: ${last}\nDetalhes (podem ter dados pessoais): ${file}`);
  process.exit(1);
});
