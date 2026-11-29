# State: Plan 001 (migration)

- **Branch:** `chore/migration-001` (off `dev`)
- **Updated:** 2026-11-29
- **Current step:** D1
- **Last completed:** Phase 3A (Postgres schema + Google-only auth), see git log
- **Next action:** Phase D: create `docs/data-model/` and start D1 (identity: Better Auth `user` + `member`, `org_config`). Inputs: `old-repo-analysis.md` (schema review section) + old migrations in a fresh read-only clone of siteProspec-o.

## Last checkpoint (after Phase 3A)
lint ✓ · tsc ✓ · vitest 7/7 ✓ · next build ✓ · e2e not run yet (needs DB).
Note: delete `web/.next` if tsc complains about removed pages (stale types).

## Blockers
- Phase 3B: user must create the new Supabase project, fill `web/.env` (DATABASE_URL, DIRECT_URL) and create a Google OAuth client.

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
| 2026-11-29 | P6.0 | Old repo analysed → old-repo-analysis.md | 70a6815 |
| 2026-11-29 | P1.9, P2 | Decisions recorded; demo code + embla, vaul, @auth/prisma-adapter, ts-node, bcryptjs removed; checkpoint green | dbde8df |
| 2026-11-29 | rev 2 | User chose full data-model redesign; Phase D added before 3B | 9707525 |
| 2026-11-29 | P3A | Postgres provider + directUrl; Google-only auth with domain hook + uuid ids; removed password/signup/email routes and forms; fixed GET /api/users role check (was open to any logged-in user); checkpoint green | (this commit) |
