import type { Prisma } from "@/generated/prisma/client";
import prisma from "@/backend/services/db";
import { planRound, type Holidays, type RoundPlan, type StepDef, type Ymd } from "@/lib/outbound/cadence";
import { todayYmd } from "@/lib/date-only";

// What every cadence computation needs, loaded once per request: steps, holidays, timezone, today.

export type CadenceContext = { steps: StepDef[]; holidays: Holidays; timezone: string; today: Ymd };

export const ymdOf = (d: Date) => d.toISOString().slice(0, 10);

type CadenceConfig = Pick<CadenceContext, "steps" | "holidays" | "timezone">;

// Steps, holidays and timezone change rarely and are read by almost every request: keep them in
// memory for a short while. The services that write them call forgetCadenceConfig() (this
// instance at once; other instances within CONFIG_TTL_MS). Off under Vitest (tests rewrite them).
const CONFIG_TTL_MS = 30_000;
let cached: { at: number; config: Promise<CadenceConfig> } | null = null;

export function forgetCadenceConfig() {
  cached = null;
}

async function readCadenceConfig(): Promise<CadenceConfig> {
  const [steps, holidays, org] = await Promise.all([
    prisma.cadenceStep.findMany({ orderBy: { step: "asc" } }),
    prisma.holiday.findMany({ select: { date: true } }),
    prisma.orgConfig.findUnique({ where: { id: 1 }, select: { timezone: true } }),
  ]);
  return { steps, holidays: new Set(holidays.map((h) => ymdOf(h.date))), timezone: org?.timezone ?? "America/Sao_Paulo" };
}

function cadenceConfig(): Promise<CadenceConfig> {
  if (process.env.VITEST) return readCadenceConfig();
  if (!cached || Date.now() - cached.at > CONFIG_TTL_MS) {
    const config = readCadenceConfig();
    cached = { at: Date.now(), config };
    config.catch(() => { if (cached?.config === config) cached = null; });
  }
  return cached.config;
}

export async function loadCadenceContext(now = new Date()): Promise<CadenceContext> {
  const config = await cadenceConfig();
  return { ...config, today: todayYmd(config.timezone, now) };
}

/** Fields of an approach the plan needs (select it with `planSelect`). */
export const planSelect = {
  id: true, memberId: true, status: true, currentRound: true, cadenceStartOn: true, closeReason: true, companyProspectionId: true,
  // the lot (lib/outbound/lot.ts): its week's allocation gives the A/B variant of the contact's messages
  cycleId: true, companyProspection: { select: { weekId: true, prospectedOn: true } },
  contact: { select: { noWhatsapp: true, phone: true, personaId: true, personaSuggestedId: true, company: { select: { sectorId: true, subsectorId: true } } } },
  touches: { select: { id: true, step: true, round: true, sentOn: true, skipped: true, createdAt: true } },
  // rounds started by a retomada (roundStartOf) + the pending one, which pauses the cadence (A3c)
  resumptions: { where: { OR: [{ startedRound: { not: null } }, { resumedAt: null }] }, select: { id: true, resumeOn: true, startedRound: true, resumedAt: true } },
} as const satisfies Prisma.ApproachSelect;
export type PlanApproach = Prisma.ApproachGetPayload<{ select: typeof planSelect }>;

/** Day the current round started: round 1 = cadenceStartOn; later rounds = the resumption that started them (A3c). */
export function roundStartOf(a: PlanApproach, timezone: string): Ymd | null {
  if (a.currentRound === 1) return a.cadenceStartOn ? ymdOf(a.cadenceStartOn) : null;
  const r = a.resumptions.find((x) => x.startedRound === a.currentRound);
  return r?.resumedAt ? todayYmd(timezone, r.resumedAt) : null;
}

/** The current round's plan, or null when the cadence hasn't started (no company yet). */
export function planOf(a: PlanApproach, ctx: CadenceContext): RoundPlan | null {
  const roundStart = roundStartOf(a, ctx.timezone);
  if (!roundStart) return null;
  return planRound({
    steps: ctx.steps, round: a.currentRound, roundStart, noWhatsapp: a.contact.noWhatsapp, noPhone: !a.contact.phone?.trim(), today: ctx.today, holidays: ctx.holidays,
    touches: a.touches.map((t) => ({ step: t.step, round: t.round, sentOn: t.sentOn ? ymdOf(t.sentOn) : null, skipped: t.skipped, skippedOn: todayYmd(ctx.timezone, t.createdAt) })),
  });
}

/** The pending retomada (B13), if any: while it waits, the approach is out of the cadence queue. */
export const pendingResumption = (a: PlanApproach) => a.resumptions.find((r) => !r.resumedAt) ?? null;

/** The next touch the hunter should send (main track first, B10b), or null: no plan, round finished or paused by a pending retomada. */
export function nextTouchOf(a: PlanApproach, ctx: CadenceContext) {
  return pendingResumption(a) ? null : planOf(a, ctx)?.next ?? null;
}

/** Every due touch, one per track (B10b); empty when paused or finished. */
export function nextTouchesOf(a: PlanApproach, ctx: CadenceContext) {
  return pendingResumption(a) ? [] : planOf(a, ctx)?.nexts ?? [];
}
