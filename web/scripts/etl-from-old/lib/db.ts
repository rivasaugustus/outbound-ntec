import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "../../../src/generated/prisma/client";

// Own clients: the app's `services/db` reads DATABASE_URL from the environment, which could be the
// live database. Here every URL is explicit.

export type Target = PrismaClient;

export function targetClient(url: string): Target {
  return new PrismaClient({ adapter: new PrismaPg({ connectionString: url, max: 4 }) });
}

/** The old database (local restore), read with raw SQL only: its schema is not the app's. */
export type Source = { rows: <T>(sql: string, ...params: unknown[]) => Promise<T[]>; close: () => Promise<void> };

export function sourceClient(url: string): Source {
  const c = new PrismaClient({ adapter: new PrismaPg({ connectionString: url, max: 2 }) });
  return {
    rows: <T>(sql: string, ...params: unknown[]) => c.$queryRawUnsafe<T[]>(sql, ...params),
    close: () => c.$disconnect(),
  };
}

/** createMany in parts, so a big load stays under the driver's parameter limit. */
export async function chunked<T>(rows: T[], write: (part: T[]) => Promise<unknown>, size = 1000) {
  for (let i = 0; i < rows.length; i += size) await write(rows.slice(i, i + size));
}
