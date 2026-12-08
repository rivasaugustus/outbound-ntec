# Plan 002: New Cadência Outbound app (new frontend from a Claude prototype + backend port)

## Context
Plan 001 delivered:
- a clean repo with updated dependencies;
- the data model live in Supabase, plus the NTec seed;
- Google login working locally and on Vercel;
- PR #1 (`chore/migration-001` → `main`).

The remaining port of the old app (siteProspec-o) is this plan, with the **frontend redone from scratch**. The user designs the UI as a **Claude prototype** from `docs/frontend/prototype-brief.md`, refines it, and brings the output back.

Decisions (2026-11-29):
- **desktop only**;
- **one approved prototype per screen before coding**;
- reuse parts of the old DESIGN.md, refined;
- a **separate dev Supabase only right before the ETL**.

**Backend (A) and frontend (B) run in parallel:** routes are built and tested while the prototype is designed.

## Checkpoint rule
Per slice/PR:
- lint, tsc, vitest (ported unit tests + integration tests incl. 401/403 per role), build;
- CI green;
- Vercel preview reviewed for UI.

One PR per slice into `dev`.

## Step 1: Plan + prototype brief
- [x] **S1.1** This plan + STATE + INDEX row; plan 001 Phase 6 → moved here; vault note updated.
- [x] **S1.2** `docs/frontend/prototype-brief.md` (self-contained input for the Claude prototype).
- [x] **S1.3** `docs/frontend/design-reference.md` (old DESIGN.md), `old-app-inventory.md`, `old-app-screenshots/` (local, gitignored), `prototype/` (where the output goes).

## Track A: Backend (starts now)
Pattern for each slice:
1. port the pure logic from the old `src/lib/*.ts` + its tests into `web/src/lib/outbound/`;
2. service + Zod schema + route (`blockForbiddenRequests` + role groups from `@/lib/auth/access`);
3. integration test.

- [x] **A0** (done by the user: b511abe, e7f2183, a8aae2e; PR #1 green) CI fix:
  - `pnpm --filter web exec playwright install --with-deps`;
  - GitHub secrets (`DATABASE_URL`, `BETTER_AUTH_SECRET`);
  - E2E must not depend on the prod DB (test DB or mocked session).
- [x] **A1** Time and config (split into PRs: A1a cycles/weeks/holidays ✅ 2026-11-30, A1b people+roles/allocations ✅ 2026-11-30, A1c sectors/sizes/personas ✅ 2026-11-30, A1d cadence steps/templates ✅ 2026-11-30 (resolveTemplate ported early: `lib/outbound/templates.ts`), A1e company blocks ✅ 2026-11-30): cycles, weeks + targets, allocations, people and roles (GC), sectors/sizes, personas (read + test matcher), cadence steps, versioned message templates, manual company blocks.
- [x] **A2** Prospecting (split: **A2a** companies ✅ 2026-11-30; **A2b** LinkedIn import + migration `contact.companyId` optional ✅ 2026-11-30; **A2c** contacts/approaches list, filters, timeline ✅ 2026-11-30):
  - companies: name normalization + 90-day block in a transaction with `FOR UPDATE`, "similar name" hint;
  - LinkedIn import (`parseLinkedInConnections`, `buildImportRows`, `enriquecimento`);
  - contacts/approaches list + filters + contact timeline.
- [x] **A3** Daily cadence. Split: **A3a** engine + queue + mark sent/undo/bulk LinkedIn 1 ✅ 2026-12-05; **A3b** message render + missing data + WhatsApp link ✅ 2026-12-05; **A3c** responses, retomadas (round 2), follow-ups ✅ 2026-12-05.
  - queue (`buildQueues`/`plannedDates` on touches + rounds, business days + holidays, next touches move with a late one);
  - mark sent/skip/no-WhatsApp;
  - `resolveTemplate`/`renderTemplate` + missing-data check;
  - WhatsApp link;
  - responses, retomadas (round 2), follow-up tasks (conversations).
- [x] **A4** ATs and Pipedrive. Split: **A4a** ATs (skill endpoint, summary, reconciliation) ✅ 2026-12-05; **A4b** AT status from Pipedrive (webhook, daily sync) ✅ 2026-12-05; **A4c** `pd_*` mirror ✅ 2026-12-05.
  - **A4a**: `/api/public/ats` with the old app's contract (Bearer `ATS_INGEST_TOKEN`; `conferir` / `marcar` / `remarcar`, same field names and answers, idempotent by card); at_event + summary in one transaction; hunter by `member.login`/aliases; contact by name + company among the hunter's approaches, else the LO reconciliation queue (suggestions, link, set hunter); linking sets the approach to AT_BOOKED; AT list/detail; undoing a reply is blocked once an AT exists. (App events realizada/no-show/cancelada moved to B5: every skill AT has a card, so its status comes from Pipedrive; only imported history (C2) could lack one.)
  - **A4b**: Pipedrive webhook (Basic auth) + daily sync (`web/vercel.json` cron, `CRON_SECRET`) on the old paths; AT status (stage, remarcada, realizada / no-show / cancelada, reaberta) from the card and its AT task, as the old app did (`eventosDoPipedrive`, golden tests ported); row lock shared with the skill's `remarcar`; webhook log with 90-day purge; outcome option ids in `org_config` (data migration).
  - **A4c**: `pd_*` mirror for the dashboards (cards with stage history, `/flow`, tasks, dealFields, person job titles), "Sincronizar agora" (`POST /api/pipedrive/sync`), as the old `espelhoPipedrive.ts` / `sincronizarCards` (golden tests ported). Hunter resolved to `memberId`. Needed by the dashboards (B6); the "avançou" rule (old `avancouNoHistorico`) went to A5a with `pipedrive_stage.countsAsAdvance`.
  - User decisions 2026-12-05: an AT linked to an approach with no positive reply in its round **records a positive reply** on the booking day (origin = last touch sent), so "respondeu" ≥ "AT marcada"; ATs come **only from the skill** (no in-app "Registrar AT"; Conversas points to the skill).
- [x] **A5** Metrics, split in three PRs:
  - [x] **A5a**: the 12 Painel semanal questions (context.md §16) for one week, `GET /api/metrics/week` (leadership). DB aggregation (Prisma counts + 4 raw queries); pure rules in `lib/outbound/metrics.ts` (pace vs target, hunter share, provisional hunter of the week, advanced, top converter). Week numbers by the week's dates; rates and conversion cycle-to-date.
  - [x] **A5b**: weekly series (team + per hunter) for Evolução, `GET /api/metrics/evolution`; Início header numbers per caller, `GET /api/metrics/home`. Shared helpers in `services/metrics/shared.ts`.
  - [x] **Hunter da Semana** (added to the A5a PR, user spec 2026-12-05, P2): Nota = Pontos × F (M, R, A, P weighted; attendance factor smoothed with K and T_BAR), Monday→Sunday, ranking with tie-breaks; constants in `org_config.hunterScore` (migration); `GET /api/metrics/hunter-week`, `GET/PUT /api/metrics/hunter-week/config`. Replaces `scoring_rule`.
  - [x] **A5c**: Competição (`GET /api/metrics/competition`: weekly Hunter da Semana rankings of the cycle + cycle ranking = sum of the weekly Notas, user decision 2026-12-05) and CSV export (backup, B25: `GET /api/exports/contatos`, `/api/exports/ranking`; `?token=` SHEET_EXPORT_TOKEN for Sheets or a leadership session).
  - [x] **A5d** (split from A5c): Testes A/B (`/api/experiments` CRUD + comparison; allocations inherit the variant; no migration): experiments CRUD for the LO (name, weeks, variants A/B, hunters through the allocation, conclusion) and the comparison per variant (reply rate, positive replies, ATs, B15).
  - [x] **A5e** (user decisions 2026-12-06, migration `20261206000100_week_score_experiment_member`): the LO closes a Competição week after its Sunday (`POST/DELETE /api/metrics/competition/weeks/:weekId/close`, `week_score` + `week_score_row`, audit_log); closed weeks show the frozen ranking (weights of that moment) in Competição, the CSV and the Painel Q2, open weeks keep recalculating. A/B tests are set up before allocating: hunters per variant in `experiment_member` (backfilled from allocations), allocations get the variant from it (new and copied).
- [x] **A6** Cross calendar (hunter + CNs) and "copiar horários disponíveis" (added 2026-12-05; after A4) ✅ 2026-12-07: `GET /api/calendar/availability` + `lib/outbound/slots.ts`; Google scope `calendar.freebusy` + offline token, tokens encrypted; no migration. User decisions 2026-12-05:
  - Google Calendar free/busy with the **calendar scope asked in each person's Google login** (no domain-wide service account);
  - CNs = the **CNs of the active cycle** (no separate list to configure);
  - available = **free for the hunter and for at least 1 CN**, in the **next 10 business days** (holidays from the cadastro), **business hours 8h–18h**;
  - the copied text can fill [DIA_SUGERIDO], and the hunter can still change it by hand.
  - User answers 2026-12-07: **1-hour slots** (on the hour); copied text **"terça (16/12) às 10h ou 14h; quarta (17/12) às 9h"**; a CN who hasn't granted the calendar scope counts as **unavailable**; OK to add the free/busy scope to the consent screen and have everyone log in again.

## Track B: Frontend (after the prototype comes back)
- [x] **B0** Capture the prototype into `docs/frontend/prototype/`; tokens → Tailwind 4 `@theme` + shadcn; freeze the component list. (2026-11-30: artifact "Outbound NTec" → `prototype/source/`; mapping + tokens + components in `prototype/README.md`; screens approved 2026-11-30, decisions in its README.)
- [x] **B1** Shell (sidebar by role, cycle/week header), login + "Aguardando acesso", base components (badges, data table, KPI, goal meter, confirm dialog, empty/loading/error). Split: **B1a** ✅ 2026-11-30 guard + login + Aguardando + shell + template removed; **B1b** ✅ 2026-11-30 base components in `web/src/components/app/ui` + gallery `/componentes` (data table moves to B2, its first user).
- [x] **B1c** Google photo as the avatar (added 2026-12-05, expanded 2026-12-07 by the user) ✅ 2026-12-07. A small slice of its own; **no migration** (`member.userId → user.image` already exists).
  - Source: the photo of the PJ Google account (@polijunior.com.br) that Google sends at login (`user.image`, Better Auth). Turn on `socialProviders.google.overrideUserInfoOnSignIn: true` (exists in better-auth 1.7) so `name`/`image` are refreshed on **every login**: a photo changed in Google shows up at the next login. It also rewrites `user.name`; the app shows `member.displayName`, so nothing visible changes.
  - Delivery: `GET /api/members/avatars` (any logged-in role) → `{ [memberId]: imageUrl }` for members with a linked user and a photo; loaded once with SWR in the app shell. A new `Avatar({ memberId?, name, size })` replaces `Initials` everywhere and falls back to the initials (same colors) when there is no photo, the image fails to load, or there is no `memberId`. No other API changes.
  - Where: sidebar/header user menu, Aguardando acesso (own photo from the session), Pessoas e papéis, Ciclos (people), Alocações, Hunters, Competição, Painel, Evolução, Início, ATs, Contatos, Bloqueios, and the gallery.
  - Image: plain `<img>` with `referrerPolicy="no-referrer"` (Google avatar URLs can refuse requests with a referrer), lazy loading, fixed size; no `next/image` remote config needed.
  - Not logged in yet, or no photo → initials (decided 2026-12-05). Caveat: an account without a photo may get Google's generated letter avatar instead of none; check on the first real logins.
  - Tests: unit (Avatar fallback, avatars map), route test (any role, 401 logged out), e2e on the gallery (photo and fallback).
- [x] **B2** Config screens (LO/GC): Ciclos e semanas ✅ B2a 2026-11-30, Alocações ✅ B2b, Cadência e mensagens ✅ B2d (no step reorder arrows: decided 2026-11-30), Personas ✅ B2c, Setores e portes ✅ B2c, Bloqueios ✅ B2d, Pessoas e papéis ✅ B2b.
- [x] **B3** Empresas + Importar + Contatos (+ contact detail). Split: **B3a** Empresas + Importar ✅ 2026-11-30; **B3b** Contatos + DataTable + drawer ✅ 2026-12-05.
- [x] **B4** Envios de hoje + Retomadas (own page, decided 2026-11-30) + Conversas + response dialog. Split: **B4a** Envios de hoje (queue by step, message + [RAPPORT]/[DIA_SUGERIDO] fields, copy/WhatsApp, mark sent/undo, reply dialog, retomar depois, more actions, Feitos hoje, past/future day) ✅ 2026-12-05; **B4b** Retomadas page + the Envios "Quadro" view (deferred from B4a) ✅ 2026-12-05; **B4c** Conversas + follow-ups, and "Registrar resposta" in the contact drawer ✅ 2026-12-05.
- [x] **B5** ATs + Conciliação + Modelos (Modelos ✅ done early in B2d). Split like B4:
  - **B5a** ATs screen ✅ 2026-12-05: numbers strip, table (era dd/mm, etapa, "Na fila de conciliação"), drawer with the event log and the Pipedrive lock; week/cycle of the active cycle by São Paulo day. No "Registrar AT" (user decision): the empty state points to the criar-card skill.
  - **B5b** Conciliação screen ✅ 2026-12-05: suggestions with the alta/média/baixa level (the score isn't a percentage), link after a confirm (no unlink yet, so no undo toast), "Escolher outra" (search), "Definir hunter"; queue count next to Conciliação (header tab) and on the ATs icon in the rail (`GET /api/ats/reconciliation/count`, `NavRoute.count`).
  - **B5c** Conversas "AT marcada" column ✅ 2026-12-05: `listConversations` also returns `booked` (AT still scheduled or met in the last 14 days); the Quadro footer points to the skill and to ATs.
  - App AT events (realizada / no-show / cancelada / remarcar) only matter for ATs without a card, which only C2 (imported history) can create: moved to C2.
- [x] **B6** Início + Painel semanal + Evolução (new in the prototype, approved 2026-11-30) + Hunters + Competição + Testes A/B. Split like B5:
  - [x] **B6a**: Painel semanal (`/painel`) on `GET /api/metrics/week`: pace gauge, KPI cards (advanced, retomadas, conciliação, Hunter da Semana), sectors + cycle highlights, ATs per hunter vs share, late hunters, prospection, reply rates by step/channel/template, conversion by sector/persona.
  - [x] **B6b**: Evolução (`/evolucao`) on `GET /api/metrics/evolution`: AT columns vs target, six small team charts with deltas, table view, per-hunter small multiples on one scale. Reusable `WeekChart` (`src/components/app/charts`, dataviz rules: one neutral series, goal steps, crosshair tooltip, keyboard).
  - [x] **B6c**: Início per role on `GET /api/metrics/home` + the existing lists: main role first (LO > CN > GC > Hunter/Ingressante) with a switcher. Hunter: team AT slots + "Minha semana" board. CN: AT agenda by meeting date (`GET /api/ats?meeting=this|next`), "Precisa de você", trend. LO: week in numbers (sparklines), team status, "Preparar a próxima semana" checklist (`leadership.nextWeek`). GC: roles, waiting for a role, not logged in yet.
  - [x] **B6d**: Hunters (`/hunters`, on `GET /api/metrics/week` + Evolução): per-hunter week table (companies vs target, touches, % on time, late now, replies with positives, ATs, advanced, Situação) and a drawer with the hunter's weeks in the cycle; the week API adds `replies`/`positive` per hunter. Competição (`/competicao`, on A5c): Hunter da Semana hero, cycle ranking bars (sum of weekly Notas), per-week ranking table (M, C, R, no-show, A, P, Pontos, F, Nota), scoring constants with "Editar pesos" for the LO (`PUT /api/metrics/hunter-week/config`), CSV links. The Hunter da Semana ranking table lives in Competição (per week).
  - [x] **B6e** (split from B6d): Testes A/B (`/testes-ab`, on A5d + A5e): one card per test of the header's cycle with variants A and B side by side (hunters, own messages, reply / positive / AT rates, leader on the reply rate), small-sample warning, conclusion; the LO creates and edits (weeks, hunters per variant before allocating, one variant per hunter), changes the status, writes the conclusion and deletes; hunter-weeks without allocation are reported after saving. Competição: "Fechar semana" / "Reabrir" for the LO (A5e) with confirmation, status line per week (closed by whom and when, past and still open, running), "fechada" in the week picker, WeightsDialog copy (new weights change only open weeks). B6 complete.
- [x] **B7** New tab "Calendário" (added 2026-12-05, with A6) ✅ 2026-12-07: the crossed calendars of the hunter and the active cycle's CNs, the available slots and "copiar horários disponíveis" (also offered as [DIA_SUGERIDO] in Envios, editable). `/calendario` under ATs (every role; leadership picks a hunter): who could be read (a CN without calendar = busy), days × hours grid (free = hunter + at least 1 CN, the number = CNs free, click to choose), text of the chosen slots or of all, "Copiar". Envios: "Sugerir da agenda" under Dia sugerido (first 2 days with slots, up to 3 hours each; still editable; field limit 80 → 200).

- [x] **B8** Two cadence tracks (added 2026-12-07, user request; context B10b) ✅ 2026-12-07 (`feat/cadence-tracks`): LinkedIn and WhatsApp chain separately (WhatsApp 1 one business day after LinkedIn 1 is sent); a late WhatsApp never holds LinkedIn back and is never late (queue, `isLate`, every late metric); no daily WhatsApp cap; a reply/AT/discard ends both; the round finishes when both tracks are done. Engine `planRound` (`nexts` one per track, `next` = main first), queue one item per due touch, mark/undo per track, Contatos track from the engine (`dueSteps`). No migration (the live DB has only test data; the ETL recomputes `isLate`).

Per screen:
- prototype approved;
- implementation with `frontend-patterns` (SWR reads, `actions/` mutations);
- Playwright e2e of the main flow;
- PR with a Vercel preview.

## Track C: Data migration and cutover
- [x] **C1** Separate dev Supabase (user creates it); migrations + seed there. ✅ 2026-12-07 with a deviation: the user's Supabase org is at the 2-project limit, so dev is a **local Postgres 17** (Homebrew service, database `outbound_dev`, roles `anon`/`authenticated` created by hand because the integrity migration grants to them); all migrations applied. `web/.env.dev` (gitignored) holds the URLs.
- [ ] **C2** ETL `scripts/etl-from-old/` implementing `docs/data-model/mapping.md`:
  - split (2026-12-07): **C2a** backup (`pg_dump` of the old project → `~/Documents/outbound-backups/`, outside the vault) + local restore `outbound_old` (public + `auth.users`), the guarded runner (own PrismaClient from `ETL_TARGET_URL`, refuses a non-localhost target without `--cutover`; wipe keeps `user`/`account`/`session`), report writer (to the backups folder: it has personal data), phases 1–3 (people, config, time); **C2b** prospection (company merge by `nameKey`, contacts → contact/approach/touch/response/resumption, `plannedOn` from `lib/outbound/cadence`); **C2c** ATs + `at_event` + `at_pipedrive_activity`, the Pipedrive mirror, snapshots, card-less AT events; **C2d** caches, the full ⚠ report, counts and ranking compared, relink `member.userId` by e-mail;
  - C2a ✅ 2026-12-07 (#47, #48): runner, backup/restore, wipe, defaults, phases 1–3, report; first real dry-run passes;
  - C2b code ✅ 2026-12-07 (`feat/c2b-prospection`): companies (merge by `nameKey`, typed names → "Não classificado", no prospection), contacts → contact/approach/touch/response/resumption, closed-hackathon archive; dry-run: 656 companies, 170 prospections, 4,095 approaches, 10,978 sends (= old), 421 replies;
  - C2c code ✅ 2026-12-07 (`feat/c2c-ats`): Pipedrive mirror (748 cards, 2,141 stage visits, 4,565 tasks, 10,276 webhooks), 16 old ATs + 56 events (status from the log), 70 IMPORT ATs (19 linked to their only exact card, status by the A4b rules; 51 pending), 17 Hacka snapshots (open-cycle week snapshots not loaded: old formula);
  - C2d code ✅ 2026-12-07 (`feat/c2d-finish`): phase 7 (caches, comparison, relink logins); totals old = new for contacts 4,095, sends 10,978, ATs 86; replies 386 → 421 (all 35 = AT without a recorded reply, C2b rule); 0 finished cadences left open; relink tested on a rolled-back user;
  - the ETL reads the **local restore**, never the live old database (`OLD_DATABASE_URL` is only for `pg_dump`);
  - user decision 2026-12-07: the old app **stays in use** while the ETL is built, so the ETL only **reads** the old database (never writes) and is **re-runnable**: dry-runs load a fresh copy into the dev database, and the same script runs again on fresh data at the cutover (a second migration);
  - `pg_dump` the old project first;
  - every imported AT gets its `at_event` log (BOOKED with the meeting time, then reschedules and the outcome): the Hunter da Semana reads C and R only from it;
  - dry-run on dev;
  - ⚠ report;
  - if imported ATs without a card exist: app AT events (realizada / no-show / cancelada / remarcar) for them, moved here from B5;
  - counts + ranking per hunter compared.
- [ ] **C3** Cutover:
  - freeze the old app → ETL on prod; ✅ ETL on prod 2026-12-07 (old dump 19:38 Brasília; re-runnable until the switch);
  - switch the skill URL, the Pipedrive webhook and the CSV links;
  - hunters log in with Google;
  - old app read-only for one cycle.
- [ ] **C4** `docs/FORKING.md` (env, org_config, seed, branding); close the plan. Draft ✅ 2026-12-07 (written while A6/B7 wait on the user); revisit after C3 (cutover steps, anything A6 adds to the env/OAuth scopes), then close the plan.

## Verification
- Brief: self-contained, every screen/role, all B1–B27 rules and the 12 questions, no real personal data.
- Backend: the ported tests keep the old cases; route tests cover auth per role.
- Screens: match the approved prototype; e2e; preview reviewed.
- Cutover: dry-run report reviewed, counts per hunter match, prod smoke test before switching the external URLs.
