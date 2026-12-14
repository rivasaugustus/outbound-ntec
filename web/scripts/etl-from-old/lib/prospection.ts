// Pure rules of the prospection phase (C2b), unit-tested in tests/unit/lib/etl-prospection.test.ts.
// One old `contacts` row → approach status, its round-1 touches and its response (mapping.md "Prospecção").

import { planRound, type StepDef, type TouchFact, type Ymd } from "../../../src/lib/outbound/cadence";

export type OldContact = {
  status: string;
  sent: (Ymd | null)[]; // sent1_at..sent5_at
  step1Date: Ymd | null;
  semWhatsapp: boolean;
  respondeuOn: Ymd | null; // local day of respondeu_em
  respostaTipo: string | null;
  respostaEtapa: number | null;
  leadOn: Ymd | null;
  atOn: Ymd | null; // at_marcada_em
  hasAtRow: boolean; // a row in `ats` points at it
  updatedOn: Ymd; // local day of updated_at
};

export type ApproachState = {
  status: "WAITING" | "IN_CADENCE" | "CONVERSATION" | "AT_BOOKED" | "DONE" | "DISCARDED";
  closeReason: "CADENCE_FINISHED" | "NEGATIVE_REPLY" | "DISCARDED" | "CLOSED_BY_HUNTER" | "CONVERSATION_CLOSED" | null;
  /** ⚠ to list in the report (empty = clean) */
  flags: string[];
};

export type TouchRow = { step: number; channel: StepDef["channel"]; plannedOn: Ymd; sentOn: Ymd | null; skipped: boolean; isLate: boolean };
export type ResponseRow = { kind: "POSITIVE" | "NEGATIVE"; respondedOn: Ymd; originStep: number; source: "respondeu_em" | "lead_em" | "at" | "ultimo_envio" | "atualizado" };

const lastSent = (c: OldContact) => {
  let step = 0, on: Ymd | null = null;
  c.sent.forEach((d, i) => { if (d && (!on || d >= on)) { step = i + 1; on = d; } });
  return { step, on };
};

/** Round-1 start: step1_date, else the earliest send (a few rows lost step 1 but kept later sends). */
export const cadenceStartOf = (c: Pick<OldContact, "step1Date" | "sent">): Ymd | null =>
  c.step1Date ?? (c.sent.filter(Boolean) as Ymd[]).sort()[0] ?? null;

export const hasBooking = (c: OldContact) => c.hasAtRow || !!c.atOn;

/**
 * Status (mapping.md `contacts.status`). Discarded wins (the hunter's explicit choice); then a booked
 * AT (an `ats` row or `at_marcada_em`, as C2c creates the IMPORT ATs from the same rule); then the reply.
 */
export function approachStateOf(c: OldContact): ApproachState {
  const flags: string[] = [];
  if (c.status === "descartado") {
    if (hasBooking(c)) flags.push("descartado com AT");
    return { status: "DISCARDED", closeReason: "DISCARDED", flags };
  }
  if (hasBooking(c)) return { status: "AT_BOOKED", closeReason: null, flags };
  const r = responseOf(c);
  if (r?.kind === "NEGATIVE") return { status: "DONE", closeReason: "NEGATIVE_REPLY", flags };
  if (r) return { status: "CONVERSATION", closeReason: null, flags };
  switch (c.status) {
    case "aguardando": return { status: "WAITING", closeReason: null, flags };
    case "em_cadencia": return { status: "IN_CADENCE", closeReason: null, flags };
    case "concluido": return { status: "DONE", closeReason: "CADENCE_FINISHED", flags };
    default: return { status: "WAITING", closeReason: null, flags: [`status desconhecido: ${c.status}`] };
  }
}

/**
 * A waiting contact of the hunter's own company starts its cadence on the load day (user decision
 * 2026-12-14): in the old app "aguardando" was already in the LinkedIn 1 queue (`buildQueues`), and
 * the new app only queues approaches with a start. Without the hunter's company it stays WAITING
 * (the hunter picks the company in Contatos, which starts it).
 */
export function startWaitingWithCompany(state: ApproachState, start: Ymd | null, hasProspection: boolean, loadDay: Ymd): { state: ApproachState; start: Ymd | null } {
  if (state.status !== "WAITING" || start || !hasProspection) return { state, start };
  return { state: { ...state, status: "IN_CADENCE" }, start: loadDay };
}

/**
 * Contacts of a closed hackathon, imported until it closed, were archived by the old app
 * (`splitHackathon`: out of the queue and Início). Their open approaches are closed at import
 * (user decision 2026-12-07): cadence → CLOSED_BY_HUNTER, conversation → CONVERSATION_CLOSED.
 */
export function archiveIfHackathon(state: ApproachState, archived: boolean): ApproachState {
  if (!archived) return state;
  if (state.status === "WAITING" || state.status === "IN_CADENCE") return { ...state, status: "DONE", closeReason: "CLOSED_BY_HUNTER" };
  if (state.status === "CONVERSATION") return { ...state, status: "DONE", closeReason: "CONVERSATION_CLOSED" };
  return state;
}

/**
 * The round-1 response, if any. A reply exists when the old row says so (status respondeu, a type,
 * a date), when there is a lead (B: lead = positive reply) or a booked AT (the app records a positive
 * reply on the booking day). Undated old replies (before 2026-11-15) → POSITIVE on the last send
 * (user decision 2026-12-07).
 */
export function responseOf(c: OldContact): ResponseRow | null {
  const replied = c.status === "respondeu" || !!c.respostaTipo || !!c.respondeuOn;
  if (!replied && !c.leadOn && !hasBooking(c)) return null;
  const kind = c.respostaTipo === "negativa" ? "NEGATIVE" : "POSITIVE";
  const last = lastSent(c);
  const origin = c.respostaEtapa ?? last.step;
  if (c.respondeuOn) return { kind, respondedOn: c.respondeuOn, originStep: origin, source: "respondeu_em" };
  if (c.leadOn) return { kind, respondedOn: c.leadOn, originStep: origin, source: "lead_em" };
  if (!replied && c.atOn) return { kind, respondedOn: c.atOn, originStep: origin, source: "at" };
  if (last.on) return { kind, respondedOn: last.on, originStep: origin, source: "ultimo_envio" };
  if (c.atOn) return { kind, respondedOn: c.atOn, originStep: origin, source: "at" };
  return { kind, respondedOn: c.updatedOn, originStep: origin, source: "atualizado" };
}

/**
 * Round-1 touches: one per sent step; a step left empty before a later sent one becomes a skipped
 * touch (the hunter moved on), except a WhatsApp step of a "sem WhatsApp" contact, which the engine
 * computes as not applicable. plannedOn comes from the new engine (chained by the real sends).
 */
export function touchesOf(c: OldContact, steps: StepDef[], holidays: ReadonlySet<Ymd>): { touches: TouchRow[]; skippedGaps: number } {
  const start = cadenceStartOf(c);
  const last = lastSent(c);
  if (!start || !last.step) return { touches: [], skippedGaps: 0 };
  const active = steps.filter((s) => s.active).sort((a, b) => a.step - b.step);
  const facts: TouchFact[] = [];
  let skippedGaps = 0;
  for (const s of active) {
    const sentOn = c.sent[s.step - 1] ?? null;
    if (sentOn) facts.push({ step: s.step, round: 1, sentOn, skipped: false });
    else if (s.step < last.step && !(c.semWhatsapp && s.channel === "WHATSAPP")) {
      facts.push({ step: s.step, round: 1, sentOn: null, skipped: true, skippedOn: null });
      skippedGaps++;
    }
  }
  const plan = planRound({ steps: active, touches: facts, round: 1, roundStart: start, noWhatsapp: c.semWhatsapp, today: start, holidays });
  const byStep = new Map(plan.steps.map((p) => [p.step, p]));
  const touches = facts.map((f) => {
    const p = byStep.get(f.step)!;
    return { step: f.step, channel: p.channel, plannedOn: p.plannedOn, sentOn: f.sentOn, skipped: f.skipped, isLate: !!f.sentOn && p.late };
  });
  return { touches, skippedGaps };
}

/** A sent date (no time in the old app) as an instant: midday in São Paulo. */
export const middayAt = (ymd: Ymd) => new Date(`${ymd}T12:00:00-03:00`);
