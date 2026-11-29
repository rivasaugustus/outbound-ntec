# State: Plan 002 (new app)

- **Branch:** `chore/migration-001` for now (PR #1); new slices on `feat/<slice>` off `dev` once PR #1 is merged
- **Updated:** 2026-11-29
- **Current step:** A0 (Track A) · prototype in progress by the user (Track B waits)
- **Last completed:** Step 1: plan, prototype brief and design references saved
- **Next action:** User builds the Claude prototype from `docs/frontend/prototype-brief.md` and saves the output in `docs/frontend/prototype/`. Meanwhile the agent does A0 (CI: Playwright install via `--filter web`, GitHub secrets, E2E without the prod DB) and then A1.

## Blockers
- Track B waits for the prototype output.
- A0 needs the user to add GitHub Actions secrets (`DATABASE_URL` of a test DB, `BETTER_AUTH_SECRET`).

## Notes
- PR #1 CI: lint ✓, typecheck ✓, integration ✓, Vercel ✓; E2E ✗ (playwright install runs at the root → `ERR_PNPM_RECURSIVE_EXEC_FIRST_FAIL`; repo secrets are empty).
- Old app screenshots for the prototype: `docs/frontend/old-app-screenshots/` (local only, gitignored).

## Log
| Date | Step | Result | Commit |
|---|---|---|---|
| 2026-11-29 | S1 | Plan 002 + prototype brief + design references | (this commit) |
