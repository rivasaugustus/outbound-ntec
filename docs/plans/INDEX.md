# Plans

Every multi-session job gets a numbered folder here with a `PLAN.md` (what) and a `STATE.md` (where we are).
To start a new plan: copy `_TEMPLATE/` to `NNN-short-name/` and add a row below.

| ID | Plan | Status | Branch | Current step |
|---|---|---|---|---|
| 001 | [Migration: clean template, Supabase, update deps, data model](001-migration/PLAN.md) | done up to 3B (Phase 6 moved to 002) | `chore/migration-001` (PR #1) | see [STATE](001-migration/STATE.md) |
| 002 | [New app: Claude prototype → new frontend + backend port + ETL](002-novo-app/PLAN.md) | in progress | `feat/<slice>` → `dev` | see [STATE](002-novo-app/STATE.md) |
| 003 | [ATs Diagnósticas registradas pelo Pipedrive](003-ats-via-pipedrive/PLAN.md) | done on branch, waiting to turn on | `feat/ats-via-pipedrive` (no PR) | see [STATE](003-ats-via-pipedrive/STATE.md) |
