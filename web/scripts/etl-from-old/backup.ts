// C2a step 1: full pg_dump of the old app (READ ONLY) + local restore that the ETL reads.
//   pnpm exec tsx scripts/etl-from-old/backup.ts            dump + restore
//   pnpm exec tsx scripts/etl-from-old/backup.ts --restore <file.dump>   restore an existing dump
// The dump goes to ~/Documents/outbound-backups (outside the vault and the repo: personal data),
// readable only by the user. Connection strings are passed as arguments and never printed.
import { spawnSync } from "node:child_process";
import { chmodSync, existsSync, mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { BACKUP_DIR, describeUrl, isLocal, loadEnv } from "./lib/env";

const PG17 = "/opt/homebrew/opt/postgresql@17/bin";
const LIBPQ = "/opt/homebrew/opt/libpq/bin"; // newer pg_dump, for a server newer than 17

function run(bin: string, args: string[], { allowFail = false } = {}) {
  const r = spawnSync(bin, args, { encoding: "utf8" });
  if (r.status !== 0 && !allowFail) throw new Error(`${bin.split("/").pop()} falhou (${r.status}): ${r.stderr.trim().slice(0, 500)}`);
  return r;
}

function serverMajor(url: string): number {
  const v = run(`${PG17}/psql`, ["-X", "-At", "-c", "show server_version_num", url]).stdout.trim();
  return Math.floor(Number(v) / 10000);
}

function dump(oldUrl: string): string {
  const major = serverMajor(oldUrl);
  // pg_dump must be at least the server's version; pg_restore (17, local) must read the archive
  const bin = major <= 17 ? PG17 : LIBPQ;
  console.log(`Servidor antigo: PostgreSQL ${major}. pg_dump de ${bin}.`);
  mkdirSync(BACKUP_DIR, { recursive: true, mode: 0o700 });
  const file = join(BACKUP_DIR, `old-app-${new Date().toISOString().replace(/[:.]/g, "-")}.dump`);
  run(`${bin}/pg_dump`, ["-Fc", "--no-password", "-f", file, oldUrl]);
  chmodSync(file, 0o600);
  console.log(`Backup completo: ${file}`);
  return file;
}

/** Local `outbound_old`: auth.users + the public schema (policies/functions that need Supabase may fail: logged). */
function restore(file: string, sourceUrl: string) {
  if (!isLocal(sourceUrl)) throw new Error(`A restauração é só local (${describeUrl(sourceUrl)} não é).`);
  const u = new URL(sourceUrl);
  const db = u.pathname.slice(1);
  const server = new URL(sourceUrl); server.pathname = "/postgres";
  run(`${PG17}/psql`, ["-X", "-q", "-c", `DROP DATABASE IF EXISTS "${db}"`, "-c", `CREATE DATABASE "${db}"`, server.toString()]);
  run(`${PG17}/psql`, ["-X", "-q", "-c", "CREATE SCHEMA auth", sourceUrl]);
  const log: string[] = [];
  for (const args of [["-n", "auth", "-t", "users"], ["-n", "public"]]) {
    const r = run(`${PG17}/pg_restore`, ["--no-owner", "--no-acl", ...args, "-d", sourceUrl, file], { allowFail: true });
    log.push(`$ pg_restore ${args.join(" ")} → status ${r.status}\n${r.stderr}`);
  }
  const logFile = join(BACKUP_DIR, "restore-last.log");
  writeFileSync(logFile, log.join("\n\n"), { mode: 0o600 });
  const counts = run(`${PG17}/psql`, ["-X", "-At", "-c",
    "select (select count(*) from auth.users), (select count(*) from information_schema.tables where table_schema='public')", sourceUrl]).stdout.trim();
  const [users, tables] = counts.split("|");
  console.log(`Restaurado em ${describeUrl(sourceUrl)}: ${users} usuários em auth.users, ${tables} tabelas em public. Avisos do pg_restore: ${logFile}`);
}

function main() {
  const env = loadEnv();
  const i = process.argv.indexOf("--restore");
  if (i > 0) {
    const file = process.argv[i + 1];
    if (!file || !existsSync(file)) throw new Error("Informe o arquivo: --restore <arquivo.dump>");
    restore(file, env.sourceUrl);
    return;
  }
  if (!env.oldUrl) throw new Error("OLD_DATABASE_URL está vazio em web/.env.dev");
  restore(dump(env.oldUrl), env.sourceUrl);
}

try { main(); } catch (e) { console.error(e instanceof Error ? e.message : e); process.exit(1); }
