import { rate } from "./metrics";

// Testes A/B (A5d, B15): the comparison of the variants. A touch belongs to the variant its hunter
// was allocated to in the week it was sent; a reply belongs to the variant of the touch that
// originated it (its originStep in the same round); an AT to the variant of the positive reply that
// led to it. Metrics that decide (B15): reply rate, positive replies and ATs, all over touches sent.

export type VariantKey = string; // experiment_variant.id
export type WeekSpan = { weekId: string; from: string; to: string }; // Monday → Sunday of each test week

export type AbTouch = { approachId: string; round: number; step: number; memberId: string; sentOn: string };
export type AbReply = { approachId: string; round: number; originStep: number | null; positive: boolean };
export type AbAt = { approachId: string | null };

/** The week of a day among the test weeks (null outside). */
export const weekOfDay = (weeks: readonly WeekSpan[], ymd: string) => weeks.find((w) => w.from <= ymd && ymd <= w.to)?.weekId ?? null;

/**
 * Counts per variant. `variantOf(weekId, memberId)` = the allocation's variant (null = not in the test that week).
 * Only touches sent during the test count; their replies and ATs count whenever they came.
 */
export function compareVariants(input: {
  weeks: readonly WeekSpan[];
  variantOf: (weekId: string, memberId: string) => VariantKey | null;
  touches: readonly AbTouch[]; replies: readonly AbReply[]; ats: readonly AbAt[];
}) {
  const counts = new Map<VariantKey, { sent: number; replies: number; positive: number; ats: number }>();
  const of = (v: VariantKey) => counts.get(v) ?? counts.set(v, { sent: 0, replies: 0, positive: 0, ats: 0 }).get(v)!;
  const touchVariant = new Map<string, VariantKey>(); // approachId|round|step → variant
  for (const t of input.touches) {
    const week = weekOfDay(input.weeks, t.sentOn);
    const v = week && input.variantOf(week, t.memberId);
    if (!v) continue;
    of(v).sent++;
    touchVariant.set(`${t.approachId}|${t.round}|${t.step}`, v);
  }
  const positiveVariant = new Map<string, VariantKey>(); // approachId → variant of its positive reply
  for (const r of input.replies) {
    const v = r.originStep === null ? undefined : touchVariant.get(`${r.approachId}|${r.round}|${r.originStep}`);
    if (!v) continue;
    of(v).replies++;
    if (r.positive) { of(v).positive++; positiveVariant.set(r.approachId, v); }
  }
  for (const a of input.ats) {
    const v = a.approachId ? positiveVariant.get(a.approachId) : undefined;
    if (v) of(v).ats++;
  }
  return new Map([...counts].map(([v, c]) => [v, { ...c, replyRate: rate(c.replies, c.sent), positiveRate: rate(c.positive, c.sent), atRate: rate(c.ats, c.sent) }]));
}

/** Small sample (prototype): few ATs in total, so the AT difference can still be chance; read the reply rate first. */
export const SMALL_SAMPLE_ATS = 10;
