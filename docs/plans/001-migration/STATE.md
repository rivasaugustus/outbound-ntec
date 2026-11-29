# State: Plan 001 (migration)

- **Branch:** `chore/migration-001` (off `dev`)
- **Updated:** 2026-11-29
- **Current step:** P0.1
- **Last completed:** S0.1 tracker structure (d097c5f)
- **Next action:** User installs pnpm 10 globally (Node 26 has no corepack): `npm i -g pnpm@10` or `brew install pnpm`. Then pin `"packageManager": "pnpm@<pnpm -v>"` in root `package.json`.

## Blockers
- P0.1: pnpm not installed and Node 26 has no corepack. Waiting on user to install pnpm globally (outside repo, so needs their OK).
- Phase 6: old repo GitHub URL not provided yet.

## Held back (package → reason)
- `typescript` 7 → typescript-eslint peer range is `>=4.8.4 <6.1.0`.
- `prisma` 8.0.0-rc → pre-release on npm `latest` tag; target stable 7.10.1.

## Log
| Date | Step | Result | Commit |
|---|---|---|---|
| 2026-11-29 | S0.1 | Tracker created | d097c5f |
| 2026-11-29 | P0.1 | Blocked: no corepack on Node 26 | (this commit) |
