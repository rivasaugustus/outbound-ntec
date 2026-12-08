import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "../../../src/generated/prisma/client";

// Own clients: the app's `services/db` reads DATABASE_URL from the environment, which could be the
// live database. Here every URL is explicit.
//
// Both sessions run in UTC, like the app's pool. The old database is restored into a local Postgres
// whose TimeZone is America/Sao_Paulo; in that session the adapter read every timestamptz 3 h early
// (an AT at 09:30 in Brasília landed as 06:30) and wrote local times as if they were UTC.
const UTC = "-c TimeZone=UTC";

export type Target = PrismaClient;

export function targetClient(url: string): Target {
  return new PrismaClient({ adapter: new PrismaPg({ connectionString: url, max: 4, options: UTC }) });
}

/** The old database (local restore), read with raw SQL only: its schema is not the app's. */
export type Source = { rows: <T>(sql: string, ...params: unknown[]) => Promise<T[]>; close: () => Promise<void> };

export function sourceClient(url: string): Source {
  const c = new PrismaClient({ adapter: new PrismaPg({ connectionString: url, max: 2, options: UTC }) });
  return {
    rows: <T>(sql: string, ...params: unknown[]) => c.$queryRawUnsafe<T[]>(sql, ...params),
    close: () => c.$disconnect(),
  };
}

/** createMany in parts, so a big load stays under the driver's parameter limit. */
export async function chunked<T>(rows: T[], write: (part: T[]) => Promise<unknown>, size = 1000) {
  for (let i = 0; i < rows.length; i += size) await write(rows.slice(i, i + size));
}
