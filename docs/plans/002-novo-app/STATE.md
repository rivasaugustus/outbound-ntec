# State: Plan 002 (new app)

- **Branch:** `chore/migration-001` for now (PR #1); new slices on `feat/<slice>` off `dev` once PR #1 is merged
- **Updated:** 2026-11-29
- **Current step:** PAUSED (2026-11-29) — waiting on the user (prototype + GitHub secrets)
- **Last completed:** Step 1: plan, prototype brief and design references saved
- **Next action (resume checklist):**
  1. User: build the Claude prototype from `docs/frontend/prototype-brief.md` (attach `design-reference.md`, `old-app-inventory.md`, screenshots in `old-app-screenshots/` if useful) and save the output in `docs/frontend/prototype/<tela>/` + tokens + component list.
  2. User: add GitHub Actions secrets `BETTER_AUTH_SECRET` and `DATABASE_URL` (a TEST database, not prod).
  3. User: review/merge PR #1 (`chore/migration-001` → `main`). Local commits after `4d2f9cf` are NOT pushed yet: run `git push` from `outbound-ntec/`.
  4. Agent: A0 (CI E2E fix) → A1 (cycles/weeks/people/config routes) → A2… per PLAN.md. Track B starts when the prototype output exists.

## Blockers
- Track B waits for the prototype output.
- A0 needs the user to add GitHub Actions secrets (`DATABASE_URL` of a test DB, `BETTER_AUTH_SECRET`).

## Notes
- PR #1 CI: lint ✓, typecheck ✓, integration ✓, Vercel ✓; E2E ✗ (playwright install runs at the root → `ERR_PNPM_RECURSIVE_EXEC_FIRST_FAIL`; repo secrets are empty).
- Old app screenshots for the prototype: `docs/frontend/old-app-screenshots/` (local only, gitignored).

## Log
| Date | Step | Result | Commit |
|---|---|---|---|
| 2026-11-29 | S1 | Plan 002 + prototype brief + design references | e8c38f9 |
| 2026-11-29 | — | Paused by the user; resume checklist written | (this commit) |
