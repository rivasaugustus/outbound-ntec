# State: Plan 001 (migration)

- **Branch:** `chore/migration-001` (off `dev`)
- **Updated:** 2026-11-29
- **Current step:** P3B.4 Vercel login (button on Vercel did nothing)
- **Last completed:** First real local login OK (user created, member linked by e-mail, isAdmin via ADMIN_EMAILS). Google button now shows errors instead of failing silently.
- **Next action:** Push the button fix so Vercel redeploys, retry login on the production domain and read the error toast / Vercel logs (suspects: DB connection from Vercel, a missing env var, or BETTER_AUTH_URL ≠ production domain). Production and local share the same Supabase DB for now.

## Last checkpoint (after P3B.2a)
lint ✓ · tsc ✓ · vitest 60/60 ✓ · next build ✓ · e2e not run yet (needs DB).
Note: delete `web/.next` if tsc complains about removed pages (stale types).

## Blockers
- Phase 3B: user must create the new Supabase project, fill `web/.env` (DATABASE_URL, DIRECT_URL) and create a Google OAuth client.

## Notes
- Draft schema checks (Prisma 7, run from `web/`): `pnpm exec prisma validate --schema ../docs/data-model/schema.draft.prisma`, then `pnpm exec prisma migrate diff --from-empty --to-schema ../docs/data-model/schema.draft.prisma --script > ../docs/data-model/schema.draft.sql`, then `integrity.check.mjs` (see its header).

## Held back (package → reason)
- `eslint` 10 → eslint-config-next 16.4.6 depends on eslint-plugin-react (peer ≤9.7), eslint-plugin-jsx-a11y and eslint-plugin-import (peer ≤9). Recheck when eslint-config-next updates.
- `typescript` 7 → typescript-eslint peer range is `>=4.8.4 <6.1.0`.
- `prisma` 8.0.0-rc → pre-release on npm `latest` tag; staying on stable 7.10.1.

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
| 2026-11-29 | P3A | Postgres provider + directUrl; Google-only auth with domain hook + uuid ids; removed password/signup/email routes and forms; fixed GET /api/users role check (was open to any logged-in user); checkpoint green | 13828f9 |
| 2026-11-29 | D0 | Paused: user will give platform context before data engineering | 8b9f2d4 |
| 2026-11-29 | D0 | Context written with user in 2 rounds (Q1–Q31, R1–R18); closed | 1161c45 |
| 2026-11-29 | D1–D9 | Data model draft written and validated; mapping covers all 34 old tables | 87b765c |
| 2026-11-29 | D (review fixes) | Advisor review fixes (nullable at.hunterId + queue CHECKs, at.cycleId, NULLS NOT DISTINCT, week overlap exclusion, future-proof RLS revoke, ETL identity via member.id, 3B auth step); integrity tested 25/25 on Postgres 17 | 3a207d7 |
| 2026-11-29 | D10 | Review answers: cycles never overlap (one active + date exclusion); retomada restart = round 2 (touch.round, response per round); integrity 32/32 | e9ec0b8 |
| 2026-11-29 | P4.1 | Minor/patch updates; react-hooks v7 lint fixes (use-mobile → useSyncExternalStore, sidebar skeleton useState); removed unused input components/validators; checkpoint green | 983a3e1 |
| 2026-11-29 | P5.2 | Prisma 7.10.1 + adapter-pg + prisma.config.ts; smoke test on PGlite OK; Turbopack warnings gone; checkpoint green | d9d0f86 |
| 2026-11-29 | P5.4 | ESLint 10 held (plugin peers); removed unused @eslint/eslintrc | 6113fef |
| 2026-11-29 | P5.5, P5.7 | Vitest 5 family + Vite 8 + @types/node 24; dropped vite-tsconfig-paths; checkpoint green | b4ade1f |
| 2026-11-29 | P5.6 | lucide-react 1.84.0, no icon renames needed; checkpoint green | f5b2fe6 |
| 2026-11-29 | P5.9 | @react-email/render 2.3.1; Phase 5 closed; checkpoint green | 8fb548e |
| 2026-11-29 | P3B.1–3B.2 | Supabase project ready (user); fixed DATABASE_URL typo (`ppostgresql`); both URLs OK; approved schema applied via migrate deploy; build red until 3B.2a | cdcee6a |
| 2026-11-29 | P3B.2a + seed | Authorization moved to member/cycle_member; migration 0200 (persona_rule regex-only, partial NULLS NOT DISTINCT indexes so Prisma diff ignores them); NTec seed (idempotent); persona matcher passes all old test cases; fixed public GET /api/users/[id] and getUserFromRequest 500; 60 tests; prod server probed OK | d726e02 |
| 2026-11-29 | P3B.4 (code) | DATABASE_POOL_MAX (1 on Vercel, 5 local) + pg timeouts; pushed branch to GitHub | aa43382 |
| 2026-11-29 | P3B.4 | Local login end-to-end OK; Google button shows errors (it used to ignore { error }) | (this commit) |
