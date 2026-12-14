import type { ApproachStatus, Channel } from "@/generated/prisma/enums";
import type { TouchState } from "@/components/app/ui/CadenceTrack";
import { ddmm, isoDate, todayYmd } from "@/lib/date-only";
import { weekCode } from "@/lib/period-label";
import { stepApplies } from "@/lib/outbound/cadence";
import type { ContactDetail, ContactPatch, ContactTouch } from "../actions/contacts";
import type { TrackStep } from "@/frontend/(user-protected)/envios/actions/envios";

// Pure helpers for Contatos (unit-tested in tests/unit/lib/contatos-utils.test.ts).

export type ContactFilters = {
  q: string; status: ApproachStatus | ""; response: "POSITIVE" | "NEGATIVE" | "NONE" | ""; pending: "company" | "jobTitle" | "phone" | "";
  weekId: string; memberId: string; resumption: boolean;
};
export const EMPTY_FILTERS: ContactFilters = { q: "", status: "", response: "", pending: "", weekId: "", memberId: "", resumption: false };

/** Query string for /api/contacts and /api/contacts/ids; empty filters are left out. */
export function contactsQuery(f: ContactFilters, page?: number, pageSize?: number): string {
  const p = new URLSearchParams();
  if (f.q.trim()) p.set("q", f.q.trim());
  if (f.status) p.set("status", f.status);
  if (f.response) p.set("response", f.response);
  if (f.pending) p.set("pending", f.pending);
  if (f.weekId) p.set("weekId", f.weekId);
  if (f.memberId) p.set("memberId", f.memberId);
  if (f.resumption) p.set("resumption", "true");
  if (page) p.set("page", String(page));
  if (pageSize) p.set("pageSize", String(pageSize));
  return p.toString();
}

export type StepDef = { step: number; label: string; channel: Channel; active: boolean };
export type DueStep = { step: number; late: boolean };

/**
 * One dash per active step, in the current round: sent, skipped (or WhatsApp with "sem WhatsApp"),
 * next (the engine's due steps, one per track, B10b; red when late), pending.
 */
export function trackSteps(steps: StepDef[], touches: ContactTouch[], round: number, noWhatsapp: boolean, dueSteps: DueStep[] = [], noPhone = false): { name: string; state: TouchState }[] {
  const byStep = new Map(touches.filter((t) => t.round === round).map((t) => [t.step, t]));
  const due = new Map(dueSteps.map((d) => [d.step, d]));
  return steps.filter((s) => s.active).sort((a, b) => a.step - b.step).map((s) => {
    const t = byStep.get(s.step);
    const d = due.get(s.step);
    let state: TouchState = "pending";
    if (t?.sentOn) state = "sent";
    else if (t?.skipped || !stepApplies(s, noWhatsapp, noPhone)) state = "skip";
    else if (d) state = d.late ? "late" : "next";
    return { name: s.label, state };
  });
}

export type TimelineKind = "connect" | "sent" | "skip" | "resume" | "positive" | "negative" | "followup-done" | "followup";
export type TimelineEvent = { kind: TimelineKind; title: string; note?: string; ymd: string; channel?: Channel };

/** Approach history → timeline events, oldest first. Date-only fields are sliced; timestamps go through São Paulo time. */
export function timelineEvents(d: Pick<ContactDetail, "connectedOn" | "week" | "history">, steps: StepDef[], timezone?: string): TimelineEvent[] {
  const label = (n: number | null) => (n == null ? "" : steps.find((s) => s.step === n)?.label ?? `Toque ${n}`);
  const at = (iso: string) => todayYmd(timezone, new Date(iso));
  const ev: TimelineEvent[] = [];
  if (d.connectedOn) ev.push({ kind: "connect", title: "Conexão aceita no LinkedIn", note: d.week ? `importada em ${weekCode(d.week.number)}` : undefined, ymd: isoDate(d.connectedOn) });
  for (const t of d.history.touches) {
    const r = t.round > 1 ? ` (R${t.round})` : "";
    if (t.sentOn) {
      const model = t.template ? `modelo ${t.template.code} v${t.template.version} · ` : "";
      ev.push({ kind: "sent", channel: t.channel, title: `${label(t.step)} enviado${r}`, note: model + (t.isLate ? `cumprido atrasado (previsto ${ddmm(t.plannedOn)})` : "no dia"), ymd: isoDate(t.sentOn) });
    } else if (t.skipped) ev.push({ kind: "skip", title: `${label(t.step)} pulado${r}`, ymd: isoDate(t.plannedOn) });
  }
  for (const r of d.history.resumptions) {
    ev.push({ kind: "resume", title: "Retomada agendada", note: [r.reason && `“${r.reason}”`, `para ${ddmm(r.resumeOn)}`].filter(Boolean).join(" · "), ymd: at(r.createdAt) });
  }
  for (const r of d.history.responses) {
    const where = label(r.originStep);
    ev.push({ kind: r.kind === "POSITIVE" ? "positive" : "negative", title: r.kind === "POSITIVE" ? "Respondeu positivo" : "Respondeu negativo", note: where ? `no ${where}` : undefined, ymd: isoDate(r.respondedOn) });
  }
  for (const f of d.history.followUps) {
    ev.push(f.doneAt
      ? { kind: "followup-done", title: "Follow-up feito", note: f.title, ymd: at(f.doneAt) }
      : { kind: "followup", title: `Follow-up para ${ddmm(f.dueOn)}`, note: f.title, ymd: isoDate(f.dueOn) });
  }
  return ev.sort((a, b) => a.ymd.localeCompare(b.ymd));
}

export type ContactForm = { name: string; jobTitle: string; phone: string; companyId: string; personaId: string; noWhatsapp: boolean };

export const formOf = (d: Pick<ContactDetail, "contact">): ContactForm => ({
  name: d.contact.name, jobTitle: d.contact.jobTitle, phone: d.contact.phone ?? "",
  companyId: d.contact.company?.id ?? "", personaId: d.contact.persona?.id ?? "", noWhatsapp: d.contact.noWhatsapp,
});

/**
 * Only the changed fields (null = nothing to save). A suggested persona is always sent, so saving
 * confirms it ("Ao salvar, fica confirmada"). Empty phone/company → null; empty job title stays "".
 */
export function contactPatch(d: Pick<ContactDetail, "contact">, f: ContactForm): ContactPatch | null {
  const o = formOf(d);
  const p: ContactPatch = {};
  if (f.name.trim() && f.name.trim() !== o.name) p.name = f.name.trim();
  if (f.jobTitle.trim() !== o.jobTitle) p.jobTitle = f.jobTitle.trim();
  if (f.phone.trim() !== o.phone) p.phone = f.phone.trim() || null;
  if (f.companyId !== o.companyId) p.companyId = f.companyId || null;
  if (f.personaId && (f.personaId !== o.personaId || !d.contact.personaConfirmed)) p.personaId = f.personaId;
  if (f.noWhatsapp !== o.noWhatsapp) p.noWhatsapp = f.noWhatsapp;
  return Object.keys(p).length ? p : null;
}

/** Bulk bar: how many are selected, and whether "todos do filtro" hit the cap. */
export function selectionLabel(count: number, all: boolean, total: number, cap: number): string {
  if (!all) return `${count} ${count === 1 ? "selecionado" : "selecionados"}`;
  return total > cap ? `${cap} selecionados (limite; o filtro tem ${total})` : `${total} selecionados · todos do filtro`;
}

/** Link that selects the whole filter, honest about the cap. */
export const selectAllLabel = (total: number, cap: number) =>
  total > cap ? `Selecionar os primeiros ${cap} de ${total} do filtro` : `Selecionar todos os ${total} do filtro`;

/** Toast after the bulk first-step mark. */
export function firstStepMessage(marked: number, skipped: number, step: string | null): string {
  const name = step ?? "Primeiro toque";
  const base = marked ? `${name} marcado em ${marked} ${marked === 1 ? "contato" : "contatos"}.` : `Nenhum contato estava em ${name}.`;
  return skipped && marked ? `${base} ${skipped} ${skipped === 1 ? "ignorado" : "ignorados"} (já passaram de ${name} ou não estão em cadência).` : base;
}

/** Toast after "Iniciar cadência": how many started and why the others stayed out. */
export function startCadenceMessage(r: { started: number; noCompany: number; blocked: number; skipped: number }): string {
  const base = r.started ? `Cadência iniciada hoje em ${r.started} ${r.started === 1 ? "contato" : "contatos"}.` : "Nenhuma cadência iniciada.";
  const out = [
    r.noCompany ? `${r.noCompany} sem empresa sua (defina a empresa no contato)` : "",
    r.blocked ? `${r.blocked} com empresa bloqueada` : "",
    r.skipped ? `${r.skipped} fora de "Aguardando início"` : "",
  ].filter(Boolean);
  return out.length ? `${base} Ficaram de fora: ${out.join("; ")}.` : base;
}

/** Toast after discarding. */
export function discardMessage(discarded: number, skipped: number): string {
  const base = discarded ? `${discarded} ${discarded === 1 ? "contato descartado" : "contatos descartados"}. Eles saem da fila.` : "Nenhum contato descartado.";
  return skipped ? `${base} ${skipped} ${skipped === 1 ? "ignorado" : "ignorados"} (em conversa, AT ou já fechados).` : base;
}

/** The reply dialog's "em qual toque": touches sent in the current round (B4c, same options as Envios). */
export function replyTrack(d: Pick<ContactDetail, "currentRound" | "history">, steps: Pick<StepDef, "step" | "label">[]): TrackStep[] {
  return d.history.touches
    .filter((t) => t.round === d.currentRound && t.sentOn && !t.skipped)
    .sort((a, b) => a.step - b.step)
    .map((t) => ({ step: t.step, label: steps.find((s) => s.step === t.step)?.label ?? `Toque ${t.step}`, state: "sent", late: t.isLate, sentOn: isoDate(t.sentOn!) }));
}
