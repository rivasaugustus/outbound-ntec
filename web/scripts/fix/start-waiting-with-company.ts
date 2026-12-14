// One-off (user decision 2026-12-14): approaches migrated as "aguardando" whose contact already has a
// company never entered the queue (the old app queued them in LinkedIn 1 without a start date; the new
// app only queues approaches with a start). Runs `startIfReady` on every WAITING approach with a
// company, in one transaction. Prints counts only.
//
//   DATABASE_URL=<direct url> pnpm exec tsx scripts/fix/start-waiting-with-company.ts [--apply]
//
// Without --apply it rolls back (dry run).
import prisma from "../../src/app/(backend)/services/db";
import { startIfReady, type StartOutcome } from "../../src/app/(backend)/services/contacts/start";

const apply = process.argv.includes("--apply");
class DryRun extends Error {}

async function main() {
  const now = new Date();
  const counts = new Map<string, Record<StartOutcome, number>>();
  try {
    await prisma.$transaction(async (tx) => {
      const rows = await tx.approach.findMany({
        where: { status: "WAITING", cadenceStartOn: null, contact: { companyId: { not: null } } },
        select: { id: true, member: { select: { displayName: true } } },
      });
      for (const r of rows) {
        const outcome = await startIfReady(tx, r.id, now);
        const c = counts.get(r.member.displayName) ?? { started: 0, "not-waiting": 0, "no-company": 0, "not-hunters-company": 0, blocked: 0 };
        c[outcome]++;
        counts.set(r.member.displayName, c);
      }
      if (!apply) throw new DryRun();
    }, { timeout: 120_000 });
  } catch (e) {
    if (!(e instanceof DryRun)) throw e;
  }
  console.log(apply ? "APLICADO" : "ENSAIO (nada gravado)");
  for (const [hunter, c] of counts) console.log(`${hunter}: começou ${c.started}; empresa não é do hunter ${c["not-hunters-company"]}; bloqueada ${c.blocked}`);
  await prisma.$disconnect();
}

main().catch(async (e) => { console.error(e); await prisma.$disconnect(); process.exit(1); });
