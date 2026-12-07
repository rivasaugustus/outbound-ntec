// C2: loads the old app's data (local restore `outbound_old`, made by backup.ts) into the new schema.
//   pnpm exec tsx scripts/etl-from-old/index.ts              into DIRECT_URL of web/.env.dev (local only)
//   pnpm exec tsx scripts/etl-from-old/index.ts --cutover    the real switch (C3): allows a remote target
// Re-runnable: every run wipes the domain tables of the target first (logins are kept). Never touches
// the old app: it reads only the local restore. The ⚠ report goes to ~/Documents/outbound-backups.
import { assertSafeTarget, describeUrl, isLocal, loadEnv } from "./lib/env";
import { sourceClient, targetClient } from "./lib/db";
import { createReport } from "./lib/report";
import { parseRoleOverrides } from "./lib/transforms";
import { wipe } from "./phases/wipe";
import { seedDefaults } from "./phases/seed";
import { loadPeople } from "./phases/people";
import { loadConfig } from "./phases/config";
import { loadTime } from "./phases/time";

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
    await loadConfig(src, db, report);
    console.log("3. Tempo");
    await loadTime(src, db, report, people, overrides);
    // C2b (prospecção), C2c (ATs, espelho, snapshots) e C2d (caches, comparação, religar logins) entram aqui.
  } finally {
    const file = report.write();
    console.log(`Relatório: ${file}`);
    await Promise.all([src.close(), db.$disconnect()]);
  }
}

main().catch((e) => {
  console.error(e instanceof Error ? e.message : e);
  process.exit(1);
});
