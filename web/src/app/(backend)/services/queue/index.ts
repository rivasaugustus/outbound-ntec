import prisma from "@/backend/services/db";
import { ApiError } from "@/utils/api/server/apiError";
import { dayProgress, dueOn, type NextTouch, type StepPlan, type Ymd } from "@/lib/outbound/cadence";
import { ymdDate } from "@/lib/outbound/dates";
import { loadCadenceContext, pendingResumption, planOf, planSelect, type CadenceContext } from "./context";
import { messageContactSelect, messageMaker, type ItemMessage } from "./messages";

export { markSent, markFirstTouchSent, undoTouch, templatePicker } from "./touches";
export { loadCadenceContext, nextTouchOf, nextTouchesOf, pendingResumption, planOf, planSelect, ymdOf, type CadenceContext, type PlanApproach } from "./context";
export { ownerOnly, type Actor } from "./actor";
export { reconcileCadence } from "./reconcile";

// Envios de hoje (A3, B10). The queue is the due touches of the hunter's IN_CADENCE approaches from
// every cycle (ingressantes keep their cadence after the hackathon, B20): one per track, so a contact
// can have its LinkedIn and its WhatsApp touch due on the same day (B10b).

// one select for the plan, the message and the card (company replaces planSelect's narrower one)
const contactSelect = {
  ...planSelect.contact.select, ...messageContactSelect,
  id: true, headline: true, phone: true, linkedinUrl: true,
  persona: { select: { id: true, label: true } },
  personaSuggested: { select: { id: true, label: true } },
} as const;

type QueueContact = { id: string; name: string; jobTitle: string; headline: string; phone: string | null; linkedinUrl: string | null; noWhatsapp: boolean; company: { id: string; name: string; sector: string; subsector: string | null } | null; persona: { id: string; label: string } | null; personaConfirmed: boolean };
/** `track` = every active step of the round (the card's cadence track and the reply dialog's "em qual toque"). */
type QueueItem = { approachId: string; round: number; contact: QueueContact; track: Pick<StepPlan, "step" | "label" | "state" | "late" | "sentOn">[]; message?: ItemMessage } & NextTouch;

/** Due approaches on `date`; with `withMessages`, each item carries its message (today only). */
async function dueItems(memberId: string, date: Ymd, now: Date, withMessages = false, ctx?: CadenceContext) {
  ctx ??= await loadCadenceContext(now);
  const rows = await prisma.approach.findMany({ where: { memberId, status: "IN_CADENCE" }, select: { ...planSelect, contact: { select: contactSelect } } });
  const make = withMessages ? await messageMaker(memberId, rows, ctx, now) : null;
  const entries = rows.flatMap((a) => {
    const plan = pendingResumption(a) ? null : planOf(a, ctx);
    if (!plan?.nexts.length) return [];
    const { id, name, jobTitle, headline, phone, linkedinUrl, noWhatsapp, company, persona, personaSuggested } = a.contact;
    const contact: QueueContact = { id, name, jobTitle, headline, phone, linkedinUrl, noWhatsapp, company: company && { id: company.id, name: company.name, sector: company.sector.name, subsector: company.subsector?.name ?? null }, persona: persona ?? personaSuggested, personaConfirmed: !!persona };
    const track = plan.steps.map(({ step, label, state, late, sentOn }) => ({ step, label, state, late, sentOn }));
    return plan.nexts.map((next) => {
      const item: QueueItem = { approachId: a.id, round: a.currentRound, contact, track, ...next, ...(make && { message: make(a, next.step) }) };
      return { item, next };
    });
  });
  return { ctx, queue: dueOn(entries, date, (i) => i.contact.name).map((e) => e.item) };
}

/** Touches sent on a day by this hunter (not skipped), newest first. */
const sentOn = (memberId: string, date: Ymd) => prisma.touch.findMany({
  where: { sentOn: ymdDate(date), skipped: false, approach: { memberId } },
  orderBy: { sentAt: "desc" },
  select: { id: true, step: true, round: true, isLate: true, approach: { select: { id: true, contact: { select: { name: true } } } } },
});

/** Per step: how many. */
function countByStep(steps: { step: number; label: string }[], rows: { step: number; late?: boolean; isLate?: boolean }[]) {
  return steps.map((s) => {
    const of = rows.filter((r) => r.step === s.step);
    return { step: s.step, label: s.label, count: of.length, late: of.filter((r) => r.late ?? r.isLate).length };
  });
}

/**
 * today: the queue (late first, then planned date), header numbers and "Feitos hoje" (undo until the
 * end of the day). A past day: what was sent per step. A future day: what is due by then per step
 * (today's late ones that aren't done roll over, as the prototype says).
 */
export async function getQueue(memberId: string | null, date: Ymd | undefined, now = new Date()) {
  if (!memberId) throw new ApiError(400, "Seu usuário não tem cadastro de pessoa: peça ao GC");
  const ctx0 = await loadCadenceContext(now);
  const day = date ?? ctx0.today;
  const steps = ctx0.steps.filter((s) => s.active).map(({ step, label, channel }) => ({ step, label, channel }));

  if (day < ctx0.today) {
    const done = await sentOn(memberId, day);
    return { mode: "history" as const, date: day, today: ctx0.today, steps, byStep: countByStep(steps, done), sent: done.length, late: done.filter((t) => t.isLate).length };
  }
  const { queue } = await dueItems(memberId, day, now, day === ctx0.today, ctx0);
  if (day > ctx0.today) return { mode: "forecast" as const, date: day, today: ctx0.today, steps, byStep: countByStep(steps, queue), total: queue.length };

  const done = await sentOn(memberId, day);
  return {
    mode: "today" as const, date: day, today: ctx0.today, steps, items: queue,
    progress: dayProgress(done.length, queue),
    // contacts that can't get their message yet (prototype stat "com dados faltando"; no template counts too)
    withMissingData: queue.filter((i) => !i.message || i.message.missing.length > 0).length,
    doneToday: done.map((t) => ({ touchId: t.id, approachId: t.approach.id, name: t.approach.contact.name, step: t.step, round: t.round, isLate: t.isLate })),
  };
}
