import type { Target } from "../lib/db";

// Empties every domain table of the target before a load. Logins are kept (Better Auth: user,
// account, session, verification) and so is the migrations table; members are relinked by e-mail
// at the end (C2d). Aborts if a kept table points at a wiped one (CASCADE would empty it too).

export const KEEP = ["user", "account", "session", "verification", "_prisma_migrations"];

export async function wipe(db: Target): Promise<string[]> {
  const tables = (await db.$queryRawUnsafe<{ t: string }[]>(
    `SELECT tablename AS t FROM pg_tables WHERE schemaname = 'public' AND tablename <> ALL($1::text[]) ORDER BY 1`, KEEP,
  )).map((r) => r.t);
  const risky = await db.$queryRawUnsafe<{ src: string; dst: string }[]>(`
    SELECT c.conrelid::regclass::text AS src, c.confrelid::regclass::text AS dst
    FROM pg_constraint c
    WHERE c.contype = 'f' AND c.connamespace = 'public'::regnamespace
      AND trim(both '"' from c.conrelid::regclass::text) = ANY($1::text[])
      AND trim(both '"' from c.confrelid::regclass::text) <> ALL($1::text[])`, KEEP);
  if (risky.length) throw new Error(`Tabelas mantidas apontam para tabelas que seriam apagadas: ${risky.map((r) => `${r.src}→${r.dst}`).join(", ")}`);
  if (tables.length) await db.$executeRawUnsafe(`TRUNCATE ${tables.map((t) => `"${t}"`).join(", ")} RESTART IDENTITY CASCADE`);
  return tables;
}
