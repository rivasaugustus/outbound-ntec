# State: Plan 001 (migration)

- **Branch:** `chore/migration-001` (off `dev`)
- **Updated:** 2026-11-29
- **Current step:** P0.1
- **Last completed:** S0.1 tracker structure (see `git log`)
- **Next action:** Run `corepack enable`, then add `"packageManager": "pnpm@10.x"` (exact version from `pnpm -v`) to root `package.json`.

## Blockers
- Phase 6: old repo GitHub URL not provided yet.

## Held back (package → reason)
- `typescript` 7 → typescript-eslint peer range is `>=4.8.4 <6.1.0`.
- `prisma` 8.0.0-rc → pre-release on npm `latest` tag; target stable 7.10.1.

## Log
| Date | Step | Result | Commit |
|---|---|---|---|
| 2026-11-29 | S0.1 | Tracker created | (this commit) |
