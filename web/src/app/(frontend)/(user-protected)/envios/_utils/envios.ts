import type { TouchState } from "@/components/app/ui";
import { addDays } from "@/lib/date-only";
import { buildMessage, MANUAL, type Values } from "@/lib/outbound/message";
import type { QueueItem, QueueStep, TrackStep } from "../actions/envios";

// Pure helpers of Envios de hoje (B4a).

/** The round's steps → the card's cadence track. */
export function trackStates(track: TrackStep[]): { name: string; state: TouchState }[] {
  return track.map((s) => ({
    name: s.label,
    state: s.state === "sent" ? "sent" : s.state === "skipped" || s.state === "not_applicable" ? "skip" : s.state === "next" ? (s.late ? "late" : "next") : "pending",
  }));
}

/** One tab per step: how many due and how many late. */
export function stepTabs(steps: QueueStep[], items: QueueItem[]) {
  return steps.map((s) => {
    const of = items.filter((i) => i.step === s.step);
    return { step: s.step, label: s.label, channel: s.channel, count: of.length, late: of.filter((i) => i.late).length };
  });
}

/** Opening tab: the first with late ones, else the first with anything, else the first step. */
export function defaultTab(tabs: { step: number; count: number; late: number }[]): number | null {
  return (tabs.find((t) => t.late) ?? tabs.find((t) => t.count) ?? tabs[0])?.step ?? null;
}

/** What the hunter types is per approach, round and step (a rapport for WhatsApp 1 doesn't leak into the next step). */
export const manualKey = (i: Pick<QueueItem, "approachId" | "round" | "step">) => `${i.approachId}:${i.round}:${i.step}`;

const LABELS: Record<string, string> = {
  "[EMPRESA]": "a empresa", "[NA_EMPRESA]": "a empresa", "[A_EMPRESA]": "a empresa", "[DA_EMPRESA]": "a empresa",
  "[CARGO]": "o cargo", "[DOR_DO_SETOR]": "a dor do setor", "[FIRST NAME]": "o nome", "[DIA_SUGERIDO]": "o dia sugerido",
};
/** "a empresa e o cargo" (deduplicated, in order). */
export function missingLabel(vars: string[]): string {
  const names = [...new Set(vars.map((v) => LABELS[v] ?? v))];
  return names.length <= 1 ? names[0] ?? "" : `${names.slice(0, -1).join(", ")} e ${names.at(-1)}`;
}

export type Composed = {
  text: string; segments: ReturnType<typeof buildMessage>["segments"];
  /** Contact data to fix (not typed by the hunter). */
  data: string[];
  /** Manual fields the text uses, and those still empty and required ([RAPPORT] is optional). */
  manual: string[]; manualMissing: string[];
  /** Copy / Abrir WhatsApp allowed. */
  ready: boolean;
} | null;

/** The final message with what the hunter typed; null without a template for the step. */
export function compose(item: Pick<QueueItem, "message">, manual: Values = {}): Composed {
  const m = item.message;
  if (!m) return null;
  const built = buildMessage(m.body, m.values, manual);
  const isManual = (v: string) => (MANUAL as readonly string[]).includes(v);
  const data = built.missing.filter((v) => !isManual(v));
  const manualMissing = built.missing.filter(isManual);
  // company is "missing" even when the text doesn't name it (server rule)
  const allData = [...new Set([...m.missing, ...data])];
  return { text: built.text, segments: built.segments, data: allData, manual: m.manual, manualMissing, ready: allData.length === 0 && manualMissing.length === 0 };
}

/** "Em qual toque veio a resposta": before the first touch + the steps sent this round; default = the last sent. */
export function replyOptions(track: TrackStep[]) {
  const sent = track.filter((s) => s.state === "sent");
  return { options: [{ value: 0, label: "Antes do primeiro toque" }, ...sent.map((s) => ({ value: s.step, label: s.label }))], initial: sent.at(-1)?.step ?? 0 };
}

/** Day navigation from the server's today (never the browser clock). */
export function dayNav(today: string, date: string) {
  return { prev: addDays(date, -1), next: addDays(date, 1), isToday: date === today, past: date < today };
}

const WEEKDAYS = ["Domingo", "Segunda-feira", "Terça-feira", "Quarta-feira", "Quinta-feira", "Sexta-feira", "Sábado"];
const MONTHS = ["janeiro", "fevereiro", "março", "abril", "maio", "junho", "julho", "agosto", "setembro", "outubro", "novembro", "dezembro"];
/** "Quinta-feira, 27 de novembro". */
export function longDay(ymd: string): string {
  const d = new Date(`${ymd}T00:00:00.000Z`);
  return `${WEEKDAYS[d.getUTCDay()]}, ${d.getUTCDate()} de ${MONTHS[d.getUTCMonth()]}`;
}

/** Error of "Retomar depois", or null: a date from today on, reason up to 300. */
export function resumeError(date: string, reason: string, today: string): string | null {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) return "Escolha o dia para retomar o contato.";
  if (date < today) return "O dia para retomar não pode ser antes de hoje.";
  if (reason.trim().length > 300) return "O motivo tem no máximo 300 caracteres.";
  return null;
}

/** Toast after "Marcar como enviado". */
export function sentMessage(item: Pick<QueueItem, "label" | "late" | "contact">, finished: boolean): string {
  const first = item.contact.name.trim().split(/\s+/)[0];
  if (finished) return `${item.label} registrado para ${first}. Cadência concluída.`;
  return `${item.label} registrado para ${first}${item.late ? " (cumprido atrasado). Os próximos toques andaram junto" : ""}.`;
}

/** Contact flags shown as badges. */
export function itemFlags(c: QueueItem["contact"]): string[] {
  return [...(!c.company ? ["sem empresa"] : []), ...(!c.jobTitle.trim() ? ["sem cargo"] : []), ...(!c.phone ? ["sem telefone"] : [])];
}

