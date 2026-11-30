# State: Plan 002 (new app)

- **Branch:** `chore/migration-001` for now (PR #1); new slices on `feat/<slice>` off `dev` once PR #1 is merged
- **Updated:** 2026-11-29
- **Current step:** PAUSED (2026-11-29). A0 done. Waiting on the user (prototype).
- **Last completed:** Step 1: plan, prototype brief and design references saved
- **Next action (resume checklist):**
  1. User: build the Claude prototype from `docs/frontend/prototype-brief.md` (attach `design-reference.md`, `old-app-inventory.md`, screenshots in `old-app-screenshots/` if useful) and save the output in `docs/frontend/prototype/<tela>/` + tokens + component list.
  2. (Optional, before real E2E flows) User: add GitHub Actions secrets `BETTER_AUTH_SECRET` and `DATABASE_URL` of a TEST database. CI currently falls back to a placeholder secret.
  3. User: review/merge PR #1 (`chore/migration-001` → `main`); all checks green on `a8aae2e`. Run `git push` from `outbound-ntec/` if `git status` says the branch is ahead.
  4. Agent: A1 (cycles/weeks/people/config routes) → A2… per PLAN.md. Track B starts when the prototype output exists.

## Blockers
- Track B waits for the prototype output.

## Notes
- PR #1 CI: all green (lint, typecheck, integration, E2E, Vercel) after the user's fixes b511abe (playwright install in web), e7f2183 (prisma generate before next build), a8aae2e (placeholder BETTER_AUTH_SECRET in CI).
- Old app screenshots for the prototype: `docs/frontend/old-app-screenshots/` (local only, gitignored).

## Log
| Date | Step | Result | Commit |
|---|---|---|---|
| 2026-11-29 | S1 | Plan 002 + prototype brief + design references | e8c38f9 |
| 2026-11-29 | — | Paused by the user; resume checklist written | (this commit) |
