import { z } from "zod";

// "Hunter da Semana" (user spec 2026-12-05, P2). Weekly score per hunter:
//   Pontos = W_M·M + W_R·R + W_A·A + W_P·P
//   taxa_suavizada = (R + K·T_BAR) / (C + K);  F = taxa_suavizada / T_BAR (C = 0 → F = 1)
//   Nota = Pontos · F
// Weights = 1 / historical chance of a booked AT reaching each step (outbound NTec 26.0 + 26.1, 345 ATs).
// Week = Monday 00:00 → Sunday 23:59 in the org timezone; every event counts in the week it happened.
// User decisions 2026-12-05: an AT canceled before its time leaves C (like a reschedule with
// notice); a past AT with no outcome yet is pending (out of C and R until the outcome arrives);
// the lead belongs to the AT's hunter (the card's Hunter field only for cards without an AT).

export const hunterScoreConfigSchema = z.object({
  wM: z.number().nonnegative(), wR: z.number().nonnegative(), wA: z.number().nonnegative(), wP: z.number().nonnegative(),
  k: z.number().nonnegative(), tBar: z.number().gt(0).lte(1),
  capP: z.number().int().nonnegative().nullable(),
}).strict();
export type HunterScoreConfig = z.infer<typeof hunterScoreConfigSchema>;

export const DEFAULT_HUNTER_SCORE: HunterScoreConfig = { wM: 1, wR: 1.2, wA: 2.9, wP: 7.3, k: 4, tBar: 0.82, capP: null };

/** Stored config (org_config.hunterScore, maybe partial or stale) over the defaults; invalid → defaults. */
export function hunterScoreConfig(stored: unknown): HunterScoreConfig {
  const merged = { ...DEFAULT_HUNTER_SCORE, ...(stored && typeof stored === "object" ? stored : {}) };
  const ok = hunterScoreConfigSchema.safeParse(merged);
  return ok.success ? ok.data : DEFAULT_HUNTER_SCORE;
}

export type WeekCounts = { M: number; C: number; R: number; A: number; P: number };
export type HunterScore = WeekCounts & {
  noShows: number; points: number; rawRate: number | null; smoothedRate: number; f: number; score: number;
};

export function scoreOf(c: WeekCounts, cfg: HunterScoreConfig = DEFAULT_HUNTER_SCORE): HunterScore {
  const p = cfg.capP === null ? c.P : Math.min(c.P, cfg.capP); // rule 7
  const points = cfg.wM * c.M + cfg.wR * c.R + cfg.wA * c.A + cfg.wP * p;
  const smoothedRate = (c.R + cfg.k * cfg.tBar) / (c.C + cfg.k || 1);
  const f = c.C === 0 ? 1 : smoothedRate / cfg.tBar;
  return { ...c, noShows: c.C - c.R, points, rawRate: c.C ? c.R / c.C : null, smoothedRate: c.C === 0 ? cfg.tBar : smoothedRate, f, score: points * f };
}

const hasEvents = (c: WeekCounts) => c.M + c.C + c.A + c.P > 0;

/** Ranking: Nota desc; ties → more A+P, fewer no-shows, more M. Hunters with no event are left out (rule 8). */
export function rankHunters<T extends WeekCounts>(rows: T[], cfg: HunterScoreConfig = DEFAULT_HUNTER_SCORE): (T & HunterScore)[] {
  return rows.filter(hasEvents).map((r) => ({ ...r, ...scoreOf(r, cfg) }))
    .sort((a, b) => b.score - a.score || (b.A + b.P) - (a.A + a.P) || a.noShows - b.noShows || b.M - a.M);
}

// ── Agenda (C, R) from the AT's append-only event log ─────────────────────────────────────────

export type ScoreEvent = { type: string; occurredAt: Date; createdAt?: Date; newScheduledFor: Date | null };
export type Slot = { time: Date; outcome: "done" | "no_show" | "pending" };

/**
 * The meetings an AT put on the agenda, each with its outcome:
 * - a reschedule before the meeting time moves the slot (with notice: the old week loses it, rule 5);
 * - a reschedule at or after the time is a no-show on the old slot plus a new slot (rule 6);
 * - canceled before the time: the slot leaves the agenda; at or after: no-show;
 * - no outcome: done when the card already moved past the diagnostic (`realizedAt`, rule 3), else pending.
 */
export function agendaSlots(events: readonly ScoreEvent[], realizedAt: Date | null): Slot[] {
  const sorted = [...events].sort((a, b) => a.occurredAt.getTime() - b.occurredAt.getTime() || (a.createdAt?.getTime() ?? 0) - (b.createdAt?.getTime() ?? 0));
  type Open = Slot & { removed?: boolean };
  const slots: Open[] = [];
  const open = (time: Date | null) => { if (time) slots.push({ time, outcome: "pending" }); };
  for (const e of sorted) {
    const cur: Open | undefined = slots.at(-1);
    const live = !!cur && !cur.removed && cur.outcome === "pending";
    switch (e.type) {
      case "BOOKED":
        if (!cur) open(e.newScheduledFor);
        break;
      case "RESCHEDULED":
        if (cur && live && e.occurredAt < cur.time) { if (e.newScheduledFor) cur.time = e.newScheduledFor; }
        else {
          if (cur && live) cur.outcome = "no_show";
          open(e.newScheduledFor);
        }
        break;
      case "NO_SHOW": if (cur) { cur.outcome = "no_show"; cur.removed = false; } break;
      case "DONE": if (cur) { cur.outcome = "done"; cur.removed = false; } break;
      case "CANCELED":
        if (cur && cur.outcome === "pending") { if (e.occurredAt < cur.time) cur.removed = true; else cur.outcome = "no_show"; }
        break;
      case "REOPENED": if (cur) { cur.outcome = "pending"; cur.removed = false; } break;
    }
  }
  const last = slots.at(-1);
  if (last && last.outcome === "pending" && !last.removed && realizedAt) last.outcome = "done";
  return slots.filter((s) => !s.removed).map(({ time, outcome }) => ({ time, outcome }));
}

// ── Funnel (A, P) from the card's stage history ───────────────────────────────────────────────

export const FUNNEL_RANK: Record<string, number> = {
  AT_DIAGNOSTICO_MARCADA: 0, AT_DIAGNOSTICO_REALIZADA: 1, AT_APROFUNDAMENTO_MARCADA: 2, PROPOSTA_AGENDADA: 3, NEGOCIACAO: 4, APROVACAO_VERBAL: 5,
};

/**
 * When the lead first reached each step (rule 2: first entry only; rule 3: a skipped step counts
 * at the jump; rule 4: won = every step, at the won time if earlier).
 */
export function funnelEntries(stages: readonly { rank: number; enteredAt: Date }[], wonTime: Date | null) {
  const first = (min: number) => {
    const times = stages.filter((s) => s.rank >= min).map((s) => s.enteredAt.getTime());
    if (wonTime) times.push(wonTime.getTime());
    return times.length ? new Date(Math.min(...times)) : null;
  };
  return { realizedAt: first(1), aprofAt: first(2), propostaAt: first(3) };
}

// ── Display (BR formats) ──────────────────────────────────────────────────────────────────────

const br = (v: number, digits: number) => v.toFixed(digits).replace(".", ",");
export const fmtScore = (v: number) => br(v, 1); // Pontos, Nota
export const fmtF = (v: number) => br(v, 3);
export const fmtRate = (v: number | null) => (v === null ? "—" : `${br(v * 100, 1)}%`);

// ── Competição (user decision 2026-12-05): weekly; the cycle = sum of each hunter's weekly Notas ──

export type WeekResult = WeekCounts & { memberId: string; score: number; points: number; noShows: number; position: number };
export type Standing = WeekCounts & { memberId: string; score: number; points: number; noShows: number; weeks: number; weeksWon: number };

/**
 * Cycle ranking from the weekly rankings: Nota summed over the weeks (a week without events adds 0);
 * counts summed too. Ties as in the week: more A+P, fewer no-shows, more M.
 */
export function cycleStandings(weeks: readonly (readonly WeekResult[])[]): (Standing & { position: number })[] {
  const by = new Map<string, Standing>();
  for (const ranking of weeks) {
    for (const r of ranking) {
      const s = by.get(r.memberId) ?? by.set(r.memberId, { memberId: r.memberId, score: 0, points: 0, noShows: 0, M: 0, C: 0, R: 0, A: 0, P: 0, weeks: 0, weeksWon: 0 }).get(r.memberId)!;
      s.score += r.score; s.points += r.points; s.noShows += r.noShows;
      s.M += r.M; s.C += r.C; s.R += r.R; s.A += r.A; s.P += r.P;
      s.weeks++; if (r.position === 1) s.weeksWon++;
    }
  }
  return [...by.values()]
    .sort((a, b) => b.score - a.score || (b.A + b.P) - (a.A + a.P) || a.noShows - b.noShows || b.M - a.M)
    .map((s, i) => ({ ...s, position: i + 1 }));
}
