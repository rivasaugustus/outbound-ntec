import { describe, it, expect } from "vitest";
import { mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { isLocal, loadEnv } from "../../../scripts/etl-from-old/lib/env";

const envFile = (body: string) => {
  const f = join(mkdtempSync(join(tmpdir(), "etl-env-")), ".env.dev");
  writeFileSync(f, body);
  return f;
};

describe("ETL env: source of a cutover", () => {
  it("reads the local restore even when the target is remote", () => {
    const env = loadEnv(envFile("ETL_TARGET_URL=postgresql://u:p@db.example.supabase.co:5432/postgres\n"));
    expect(isLocal(env.targetUrl)).toBe(false);
    expect(isLocal(env.sourceUrl)).toBe(true);
    expect(new URL(env.sourceUrl).pathname).toBe("/outbound_old");
  });

  it("uses the local target's server for the restore", () => {
    const env = loadEnv(envFile("DIRECT_URL=postgresql://me@127.0.0.1:5433/outbound_dev\n"));
    expect(env.sourceUrl).toBe("postgresql://me@127.0.0.1:5433/outbound_old");
  });
});
