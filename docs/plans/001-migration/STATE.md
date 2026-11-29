# State: Plan 001 (migration)

- **Branch:** `chore/migration-001` (off `dev`)
- **Updated:** 2026-11-29
- **Current step:** P1.9 / P6.1 (waiting on user decisions)
- **Last completed:** P1.1-P1.7 mobile removed (cdea4da)
- **Next action:** Get user answers on: (1) DB strategy for the old Supabase data, (2) auth migration, (3) what "multi-tenant / adapt to their style" means, (4) delete template demo code. Then rewrite Phase 3 and Phase 6 steps in PLAN.md.

## Baseline (after Phase 1)
lint ✓ · tsc ✓ · vitest 2/2 ✓ · next build ✓ · e2e not run yet (needs DB).

## Blockers
- Phase 3 depends on the DB-strategy decision (old app already has a 39-migration Supabase schema with prod data).

## Held back (package → reason)
- `typescript` 7 → typescript-eslint peer range is `>=4.8.4 <6.1.0`.
- `prisma` 8.0.0-rc → pre-release on npm `latest` tag; target stable 7.10.1.

## Log
| Date | Step | Result | Commit |
|---|---|---|---|
| 2026-11-29 | S0.1 | Tracker created | d097c5f |
| 2026-11-29 | P0.1 | Blocked: no corepack on Node 26 | 48653e9 |
| 2026-11-29 | P0 | pnpm 12.23.0 pinned, settings → pnpm-workspace.yaml, .npmrc removed. Build failed on duplicate @types/react (fixed by P1) | bbc0a45 |
| 2026-11-29 | P1.1-P1.7 | Mobile removed; checkpoint green | cdea4da |
| 2026-11-29 | P6.0 | Old repo analysed → old-repo-analysis.md | (this commit) |
