import { ddmm } from "@/lib/date-only";
import type { Conversation } from "../actions/conversations";

// Pure helpers of Conversas (B4c; unit-tested in tests/unit/lib/conversas-utils.test.ts). "today" is
// always the server's.

export type ConversationView = "hoje" | "atrasados" | "todas";
export type BadgeLook = { text: string; tone: "danger" | "primary" | "outline" };

const days = (from: string, to: string) => Math.round((Date.parse(`${to}T00:00:00Z`) - Date.parse(`${from}T00:00:00Z`)) / 86_400_000);
const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;
const first = (name: string) => name.trim().split(/\s+/)[0];

/** "respondeu hoje" / "respondeu há 3 dias". */
export function repliedLabel(respondedOn: string, today: string): string {
  const n = days(respondedOn, today);
  return n <= 0 ? "respondeu hoje" : `respondeu há ${plural(n, "dia", "dias")}`;
}

/** Due badge of an open follow-up: late (red), today, tomorrow or a date. */
export function dueLabel(dueOn: string, today: string): BadgeLook {
  const n = days(today, dueOn);
  if (n < 0) return { text: `atrasado ${plural(-n, "dia", "dias")}`, tone: "danger" };
  if (n === 0) return { text: "hoje", tone: "primary" };
  return { text: n === 1 ? `amanhã · ${ddmm(dueOn)}` : ddmm(dueOn), tone: "outline" };
}

const isToday = (c: Conversation, today: string) => c.nextFollowUp?.dueOn === today;
const isLate = (c: Conversation) => !!c.nextFollowUp?.late;

/** Counts of the view tabs ("Follow-ups de hoje", "Atrasados", "Todas"). */
export const viewCounts = (items: Conversation[], today: string): Record<ConversationView, number> => ({
  hoje: items.filter((c) => isToday(c, today)).length,
  atrasados: items.filter(isLate).length,
  todas: items.length,
});

export function inView(items: Conversation[], view: ConversationView, today: string): Conversation[] {
  if (view === "hoje") return items.filter((c) => isToday(c, today));
  if (view === "atrasados") return items.filter(isLate);
  return items;
}

/** Quadro column. "AT marcada" comes with A4 (an AT takes the contact out of CONVERSATION). */
export const stageOf = (c: Conversation): "respondeu" | "followup" => (c.nextFollowUp ? "followup" : "respondeu");

/** Error of the follow-up dialog, or null. Past dates only when editing an old task. */
export function followUpError(title: string, dueOn: string, today: string, editing = false): string | null {
  if (!title.trim()) return "Escreva a tarefa.";
  if (title.trim().length > 200) return "Até 200 caracteres.";
  if (!/^\d{4}-\d{2}-\d{2}$/.test(dueOn)) return "Escolha a data.";
  return !editing && dueOn < today ? "A data não pode ser antes de hoje." : null;
}

export const closedMessage = (name: string) => `Conversa com ${first(name)} encerrada.`;
export const createdMessage = (dueOn: string, today: string) => `Tarefa criada para ${dueOn === today ? "hoje" : ddmm(dueOn)}.`;
