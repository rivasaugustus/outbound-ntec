---
tipo: referencia
status: aprovado
tags: [outbound-ntec, frontend, prototipo]
criado: 2026-11-30
---
# Prototype output (B0)

**Source:** the Claude artifact "Outbound NTec" (https://claude.ai/artifact/7TsMs3a5msXT9iXVhZKsXJ, version `1796044127-1dba`, updated 2026-11-30), downloaded as-is into [`source/`](source/). Open `source/index.html` in a browser to run it. Use the "Protótipo" bar to switch the viewer role and the screen state (normal / vazio / carregando / erro).

Not the same artifact as "Cadência Outbound · Redesign NTec" (2026-11-16), which is an earlier design.

## Screens: plan → prototype

Every screen in PLAN.md exists in the prototype. Route = the `#hash` in the prototype and the proposed Next.js path.

| Slice | Plan screen | Prototype route | File | Roles (nav) | Notes |
|---|---|---|---|---|---|
| B1 | Login | `login` | `screens/auth.js` | public | Google only, states idle/loading/error |
| B1 | Aguardando acesso | `aguardando` | `screens/auth.js` | logged in, no role | |
| B1 | Shell | rail + top bar | `ui.js` | all | Sidebar groups by role (below) |
| B2 | Ciclos e semanas | `ciclos` | `screens/config.js` | LO | |
| B2 | Alocações | `alocacoes` | `screens/config.js` | LO | |
| B2 | Cadência e mensagens | `cadencia` | `screens/config.js` | LO | Version history dialog |
| B2 | Personas | `personas` | `screens/config.js` | LO | |
| B2 | Setores e portes | `setores` | `screens/config.js` | LO | Subsectors |
| B2 | Bloqueios | `bloqueios` | `screens/config.js` | LO | |
| B2 | Pessoas e papéis | `pessoas` | `screens/config.js` | GC | |
| B3 | Empresas | `empresas` | `screens/prospeccao.js` | Hunter, Ingressante | |
| B3 | Importar | `importar` | `screens/prospeccao.js` | Hunter, Ingressante | |
| B3 | Contatos + detalhe | `contatos` + drawer | `screens/contatos.js` | all | Contact drawer is reused by Envios |
| B4 | Envios de hoje | `envios` | `screens/envios.js` | Hunter, Ingressante | One tab per cadence step |
| B4 | Retomadas | tab `ret` inside `envios` → **own page `retomadas`** | `screens/envios.js` | Hunter, Ingressante | **Decision 2026-11-30: its own page** (sidebar item next to Envios de hoje), reusing the tab's list and dialogs |
| B4 | Conversas | `conversas` | `screens/prospeccao.js` | Hunter, Ingressante | |
| B4 | Response dialog | dialog in `envios` | `screens/envios.js` | Hunter, Ingressante | Also "Retomar depois", "contato avulso" |
| B5 | ATs | `ats` | `screens/reunioes.js` | all | "Registrar AT" dialog |
| B5 | Conciliação | `conciliacao` | `screens/reunioes.js` | CN, LO, GC | |
| B5 | Modelos | `modelos` | `screens/reunioes.js` | all | Read-only for everyone; LO edits in Cadência |
| B6 | Início | `inicio` | `screens/inicio.js` | all | Different for hunter vs. leadership |
| B6 | Painel semanal | `painel` | `screens/lideranca.js` | CN, LO, GC | |
| B6 | Hunters | `hunters` | `screens/lideranca.js` | CN, LO, GC | |
| B6 | Competição | `competicao` | `screens/lideranca.js` | CN, LO, GC | Hunters don't see it |
| B6 | Testes A/B | `testes-ab` | `screens/lideranca.js` | CN, LO, GC | |
| B6 | **Evolução** (new, approved) | `evolucao` | `screens/evolucao.js` | CN, LO, GC | Week-by-week charts (team and per hunter). Needs weekly series from A5 metrics. |

### Sidebar (from `ui.js` SECTIONS)
- Início (all)
- Envios de hoje, with queue count (Hunter, Ingressante)
- Retomadas (Hunter, Ingressante), own page per the 2026-11-30 decision
- Conversas (Hunter, Ingressante)
- Contatos e empresas: Contatos (all), Empresas and Importar conexões (Hunter, Ingressante)
- ATs: ATs (all), Conciliação (CN, LO, GC), with reconciliation count
- Painel: Semana, Evolução, Hunters, Competição, Testes A/B (CN, LO, GC)
- Modelos de mensagem (all)
- Configuração: Ciclos e semanas, Alocações, Cadência e mensagens, Personas, Setores e portes, Bloqueios (LO)
- Pessoas e papéis (GC)

## Tokens

Dark only ("warm graphite"); the prototype has no light theme. Implemented in `web/src/app/globals.css` (`@theme`) and the shadcn variables are mapped onto them. Fonts: Inter (400–800) and JetBrains Mono (500) via `next/font`.

| Group | Tokens (Tailwind name → value) |
|---|---|
| Surfaces | `bg` #141211 · `panel` #25231F (gradient `bg-panel` #2E2C28→#25231F) · `panel-flat` #1A1816 · `raised` #3A3834 / hover #44423D · `chip` #4A4844 · `chip-strong` #57554F · `well` rgba(0,0,0,.25) · `col` rgba(255,248,235,.035) |
| Lines | `line` rgba(255,248,235,.08) · `line-strong` .17 · `panel-border` .07 · `outline` #ECEAE6 |
| Text | `heading` #F5F3F0 · `fg` #DAD7D2 · muted #A6A39D (shadcn `muted-foreground`) · `subtle` #908D87 |
| Brand | `ntec` #1A6CF0 · `ntec-hover` #2F7DF7 · `ntec-text` #6AAEFF · `ntec-soft` · `ntec-line` |
| Channels | `li` (LinkedIn) #6AAEFF · `wa` (WhatsApp) #45D0BE · `call` #C39BFF |
| Status | `ok` #7CCB95 · `warn` #E9B160 / text #EFC37E · `danger` #E5676D / text #F0898D, each with `-soft` (and `-line`) |
| Light pill | `light-pill` #DAD8D7 on `on-light` #1A1816 (active nav item, counters) |
| Radius | `chip` 999px · `control` 10px · `card` 16px · `col` 22px · `panel` 26px |
| Other | `shadow-pop` · ease `out-quint` cubic-bezier(.23,1,.32,1) · charts: marks #E2E0DC, goal line #6AAEFF |

## Components (frozen list)

From `window.UI` in `source/ui.js` and the CSS classes in `source/app.css`. "shadcn" = the primitive to build on; "custom" = our own component in `web/src/components/`.

| Prototype helper / class | Component | Built on |
|---|---|---|
| rail, `rail-group`, `.top`, `.title-row`, `.stats` | `AppShell` (sidebar by role + cycle/week header + page title/stats) | shadcn `sidebar` |
| `btn` (primary, secondary, ghost, light, outline, danger, danger-ghost, wa, done; sm/lg/icon) | `Button` variants | shadcn `button` |
| `input`, `select`/`selectHtml`, `textarea`, `check`, `radio-cards`, `field` | form fields | shadcn `input`, `select`, `textarea`, `checkbox`, `radio-group`, `label` |
| `badge` (+ `b-li`, `b-wa`, `b-call`, `b-ok`, `b-warn`, `b-danger`, `b-dashed`, `b-primary`), `chBadge`, `personaBadge`, `statusBadge`, `flagBadge` | `Badge` + `ChannelBadge`, `PersonaBadge`, `StatusBadge`, `FlagBadge` | shadcn `badge` |
| `av`, `av-stack` | `Avatar`, `AvatarStack` | shadcn `avatar` |
| `track` | `CadenceTrack` (sent / next / late / skip / pending dots, round R2) | custom |
| `meter`, `dashbar`, `progress-big`, `hbar` | `GoalMeter`, `DashBar`, `ProgressBig` | custom |
| `stat`, `kpi`, `kpi-strip`, `tile` | `Stat`, `KpiStrip` | custom |
| `signal`, `sigKind` | `Signal` (traffic-light status for hunter obligations) | custom |
| `t`, `table-wrap`, `filters`, `search`, `bulkbar`, `pager` | `DataTable` (filters, search, bulk selection incl. "select all in filter", pagination) | shadcn `table` + TanStack Table |
| `tabs`/`tab`, `seg` | `Tabs`, `SegmentedControl` | shadcn `tabs`, `toggle-group` |
| `openDialog`/`dialog`, `confirmDialog` | `Dialog`, `ConfirmDialog` | shadcn `dialog`, `alert-dialog` |
| `openDrawer`/`drawer` | `Drawer` (contact detail) | shadcn `sheet` |
| `toast` (with undo) | toasts | react-hot-toast (project convention) |
| `banner` (info, warn, danger), `error-box`, `empty`, `skeleton`/`sk` | `Banner`, `ErrorState`, `EmptyState`, `Skeleton` | shadcn `alert`, `skeleton` |
| `timeline`, `tl-item` | `Timeline` | custom |
| `board`, `col`, `kcard`, `col-foot` | `Board` (kanban columns) | custom |
| `msg-preview`, `renderMsg`, `missingFor`, `missing-strip` | `MessagePreview` (template with variables + missing-data strip) | custom |
| `copyText` | `CopyButton` | custom |
| `agenda` | `Agenda` (ATs by day) | custom |
| `guide`, `guide-step` | `FunnelGuide` (the 7-step funnel on Início) | custom |
| `celebrate`, `confetti` | `Celebrate` (goal reached) | custom |
| `mascot`, `assets/mascote*.png` | `Mascot` | custom (assets to `web/public/`) |
| Charts: `Charts.chart` (column/line with goal line, partial last week, keyboard tooltip), `Charts.spark` | `WeeklyChart`, `Sparkline` | custom SVG (or Recharts) |
| `ic(name)` | icons | `lucide-react` (same names) |

## Decisions (approved by the user, 2026-11-30)
1. **Evolução** stays (B6). A5 must provide weekly series per team and per hunter.
2. **Retomadas** gets its **own page**, not a tab in Envios de hoje (B4).
3. **Dark only** for now; a light theme may come later (tokens are centralized in `globals.css`).
4. **Modelos de mensagem** is visible to everyone, read-only; only the LO edits (in Cadência e mensagens).
