# State: Plan 002 (new app)

- **Branch:** one `feat/<slice>` per slice off `dev`, PR into `dev`. (`dev` fast-forwarded to `main` on 2026-11-30 after PR #1 was merged.)
- **Updated:** 2026-12-05 (PR #19 merged; A3a PR open).
- **Current step:** A3a done (PR `feat/a3a-cadence-queue` → `dev`); A3b next.
- **Last completed:** A3a: cadence engine `lib/outbound/cadence.ts` (business days + holidays, chained planned dates per round, lateness, queue order, day progress; old app cases ported), `services/queue` (context, queue today/history/forecast, mark sent with template stamp + company lock + close on last touch, bulk first step, undo same day). Routes `/api/touches` (POST), `/api/touches/queue` (GET), `/api/touches/first-step` (POST), `/api/touches/[id]` (DELETE), PROSPECTORS only. Contatos: "Próximo envio" column, red overdue dash, bulk "Marcar LinkedIn 1 como enviado hoje".
- **Next action (resume checklist):**
  1. User: review/merge the A3a PR.
  2. Agent: A3b message render: real values for the variables (`render-template.ts`) with the template from `templatePicker` (same as the stamp), missing-data check (company always; [CARGO]/[DOR_DO_SETOR] only if the text uses them), WhatsApp link (`wa.me/55…`). Add it to the queue items.
  3. Agent: A3c responses (positive → CONVERSATION, negative → DONE; a reply can arrive after CADENCE_FINISHED), retomadas (queue on the date, "retomei" / round 2 via `Resumption.startedRound`, which `roundStartOf` already reads), follow-up tasks.
  4. (Optional, before real E2E flows) User: GitHub Actions secrets `BETTER_AUTH_SECRET` and `DATABASE_URL` of a TEST database.

## Blockers
- None.

## Open questions for the user
- Which database does the Vercel preview use? If it is the real Supabase, data created there while testing is real (asked since B2a, still unanswered).

## Notes
- Old app code (`~/Documents/siteProspec-o`): user allowed read-only access on 2026-11-30 to port the import parser and its tests.
- Contacts may be "sem empresa" (user decision 2026-11-30): `contact.companyId` becomes optional in A2b.
- Template priority (user decision 2026-11-30, old app order): variant › subsector+persona › subsector › sector+persona › sector › persona › default (`lib/outbound/templates.ts`).
- Message variables + preview renderer: `lib/outbound/render-template.ts` (A3 fills real values).
- Frontend pattern (B2a): `page.tsx` (client) composes; `actions/` = SWR hooks + mutations via `@/lib/api-client`; `_utils/` pure + unit-tested; `_components/` take props/callbacks and are also rendered with sample data in `/componentes` (only visual check without a Google session). Dates: slice ISO strings (`@/lib/date-only`), never `new Date()` for display. The full DataTable waits for Contatos (B3).
- Activating a cycle requires an active GC in it (otherwise everyone would be locked out, since only the active cycle's roles count).
- Cadence steps can't be reordered or deleted (touches store the step number). User decision 2026-11-30: **drop the ↑/↓ arrows** on Cadência; deactivate or append instead.
- Base components: `web/src/components/app/ui` (import from `@/components/app/ui`); gallery `/componentes` is open without login only when `VERCEL_ENV !== "production"`.
- Access between cycles (user decision 2026-11-30): with no ACTIVE cycle, roles come from the most recent cycle the person has a role in (`services/auth/access.ts`). With an active cycle, only its roles count.
- Sidebar = `src/lib/nav.ts` (`navFor`), page access = `src/lib/route-guard.ts`; screens not built yet render `[...slug]` "em construção"; each slice adds a real route folder.
- No stacked PRs: each slice branches off `dev` (PR #3 got merged into its stacked base and had to be redone as #4).
- A1a/A1b not yet exercised against a real DB (no dev Supabase until C1): the 409 mapping for exclusion/check violations (P2039 + SQLSTATE 23P01/23514) is unit-tested on the error shape read from the Prisma 7 runtime. Closing a cycle does not yet write `cycle_snapshot` (A5).
- Prototype source: Claude artifact "Outbound NTec" (https://claude.ai/artifact/7TsMs3a5msXT9iXVhZKsXJ, version 1796044127-1dba).
- Old app screenshots: `docs/frontend/old-app-screenshots/` (local only, gitignored).
- Discard (confirmed by the user 2026-12-05, B3b): only WAITING/IN_CADENCE can be discarded; conversation/AT/done are closed by their own flows. This keeps "Desfazer" exact without storing the previous status.
- Lateness (decision 2026-12-05, A3a, from data-model README `touch` + B10/R5): late = past the touch's own chained planned date; the touches after a late one move along and are on time if done on their new date. The old app compared with the original schedule (every later touch stayed late). The ETL (C2) must compute `isLate` the same way.
- "Sem WhatsApp" is computed (WhatsApp steps don't apply), not stored as skipped touches, so the flag can be undone. Explicit skips (none in the UI yet) chain from the day they were recorded. Step 1 starts from `cadenceStartOn` (import day), not `connectedOn`.
- Known gap (A3a): if the LO deactivates every step a contact still had left, its approach stays IN_CADENCE with no next touch (out of the queue). Close those in `saveCadence` (with `reconcileCadence`) or in A5. Toggling "sem WhatsApp" already reconciles (closes/reopens).
- Queue = the hunter's IN_CADENCE approaches from every cycle (B20). Undo = only today's latest touch; reopens a CADENCE_FINISHED close.
- Contact drawer: `contatos/_components/ContactDrawer` takes an approach id and fetches its own data, so Envios (B4) reuses it. Contatos has no column sorting (the API has no `sort`); the prototype's sort arrows were dropped.

## Log
| Date | Step | Result | Commit |
|---|---|---|---|
| 2026-11-29 | S1 | Plan 002 + prototype brief + design references | e8c38f9 |
| 2026-11-29 | — | Paused by the user; resume checklist written | faccd8a |
| 2026-11-29 | A0 | CI green on PR #1 (merged) | 252f370 |
| 2026-11-30 | B0 | Prototype captured, tokens, component list | 2be2b61 |
| 2026-11-30 | A1a | Cycles, weeks + targets, holidays API (+49 tests) | 9f0355d |
| 2026-11-30 | — | PR #2, #4 merged into `dev` | — |
| 2026-11-30 | B0 | Prototype approved (Evolução kept, Retomadas own page, dark only, Modelos visible to all); stray `[]()` removed from the brief | (this commit) |
| 2026-11-30 | A1b | People, roles, allocations API (+28 tests) | PR #5 |
| 2026-11-30 | B1a | Route guard, login, Aguardando, shell, template removed, between-cycles access | PR #6 |
| 2026-11-30 | B1b | Base components + gallery | (this commit) |
| 2026-11-30 | A1c | Sectors, sizes, personas API (+24 tests) | (this commit) |
| 2026-11-30 | A1d | Cadence steps, versioned templates, resolve (+21 tests) | (this commit) |
| 2026-11-30 | A1e | Company blocks + name normalization (+20 tests); A1 complete | (this commit) |
| 2026-11-30 | B2a | Ciclos e semanas screen + API additions (+16 tests) | (this commit) |
| 2026-11-30 | B2b | Pessoas e papéis + Alocações screens (+7 tests) | (this commit) |
| 2026-11-30 | B2c | Setores e portes + Personas screens (+8 tests) | (this commit) |
| 2026-11-30 | B2d | Cadência e mensagens, Modelos, Bloqueios screens; template priority = old app order (+5 tests); B2 complete | (this commit) |
| 2026-11-30 | A2a | Companies API: preview, register with lock, list, edit (+16 tests) | (this commit) |
| 2026-11-30 | A2b | LinkedIn import (old parser + tests), preview/commit, contact.companyId optional (+66 tests) | (this commit) |
| 2026-11-30 | A2b | Migration applied to Supabase (agent, as agreed) | — |
| 2026-11-30 | A2c | Contacts API: list/filters/ids, detail, edit, discard/restore (+12 tests); A2 complete | (this commit) |
| 2026-11-30 | B3a | Empresas + Importar conexões screens (+5 tests) | (this commit) |
| 2026-12-05 | A3a | Cadence engine, queue, mark sent/undo/bulk first step; Contatos Próximo envio + overdue dash + bulk LinkedIn 1 (+35 tests) | (this commit) |
| 2026-12-05 | B3b | Contatos + DataTable + contact drawer; discard semantics fixed (+15 tests, +3 e2e); B3 complete | (this commit) |
