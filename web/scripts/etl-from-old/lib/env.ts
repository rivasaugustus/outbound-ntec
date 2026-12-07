import { readFileSync } from "node:fs";
import { homedir, userInfo } from "node:os";
import { join } from "node:path";
import { parse } from "dotenv";

// The ETL reads ONLY web/.env.dev (never web/.env, which points at the live database) and never
// prints connection strings. `dotenv/config` is not imported anywhere in this folder on purpose.

export const ENV_FILE = join(__dirname, "..", "..", "..", ".env.dev");
export const LOCAL_DEV_URL = `postgresql://${encodeURIComponent(userInfo().username)}@localhost:5432/outbound_dev`;
export const BACKUP_DIR = join(homedir(), "Documents", "outbound-backups");

export type EtlEnv = {
  /** old app (Supabase), only for pg_dump */
  oldUrl: string | null;
  /** local restore of the old database that the ETL reads */
  sourceUrl: string;
  /** database the ETL writes (dev by default) */
  targetUrl: string;
  /** "email=LO+CN;email=GC" (personal data: kept out of git) */
  roleOverrides: string;
};

export function loadEnv(file = ENV_FILE): EtlEnv {
  const env = parse(readFileSync(file));
  // empty → the local dev database (editors re-saving an old copy of the file kept blanking these)
  const targetUrl = env.ETL_TARGET_URL || env.DIRECT_URL || LOCAL_DEV_URL;
  return {
    oldUrl: env.OLD_DATABASE_URL || null,
    // the restore is always local: a remote target (cutover) must not move the source with it
    sourceUrl: env.ETL_SOURCE_URL || withDatabase(isLocal(targetUrl) ? targetUrl : LOCAL_DEV_URL, "outbound_old"),
    targetUrl,
    roleOverrides: env.ETL_ROLE_OVERRIDES ?? "",
  };
}

/** Same server, another database name. */
export function withDatabase(url: string, db: string): string {
  const u = new URL(url);
  u.pathname = `/${db}`;
  return u.toString();
}

/** "host/db" for logs, without user or password. */
export function describeUrl(url: string): string {
  const u = new URL(url);
  return `${u.hostname}:${u.port || "5432"}${u.pathname}`;
}

const LOCAL = new Set(["localhost", "127.0.0.1", "::1", "[::1]"]);
export const isLocal = (url: string) => LOCAL.has(new URL(url).hostname);

/**
 * The ETL wipes the target's domain tables. Anything but a local database needs `--cutover`
 * (the real switch, run on purpose).
 */
export function assertSafeTarget(url: string, cutover: boolean): void {
  if (!isLocal(url) && !cutover) {
    throw new Error(`Destino ${describeUrl(url)} não é local: rode com --cutover só na virada (C3).`);
  }
}
