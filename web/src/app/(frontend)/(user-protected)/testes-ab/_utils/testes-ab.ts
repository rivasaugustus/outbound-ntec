import { ddmm } from "@/lib/date-only";
import type { Experiment, ExperimentInput, ExperimentStatus, Missing, Rate, Variant } from "../actions/testes-ab";

// Pure text and rules of the Testes A/B screen (B6e, prototype 5.14), unit-tested.

export const wk = (n: number) => `S${String(n).padStart(2, "0")}`;
export const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;

export const STATUS: Record<ExperimentStatus, { label: string; tone: "outline" | "primary" | "neutral" }> = {
  PLANNED: { label: "Planejado", tone: "outline" },
  RUNNING: { label: "Em andamento", tone: "primary" },
  FINISHED: { label: "Encerrado", tone: "neutral" },
};

/** "S09 a S11 · 07/12 a 25/12" (one week: "S09 · 07/12 a 11/12"). */
export function weeksLabel(e: Pick<Experiment, "startWeek" | "endWeek">) {
  const n = e.startWeek.number === e.endWeek.number ? wk(e.startWeek.number) : `${wk(e.startWeek.number)} a ${wk(e.endWeek.number)}`;
  return `${n} · ${ddmm(e.startWeek.startsOn)} a ${ddmm(e.endWeek.endsOn)}`;
}

export const PHASE = { before: "ainda não começou", during: "acontecendo agora", after: "semanas encerradas" } as const;

/** "12,5%" or "—" without touches. */
export const pctText = (r: Rate) => (r.pct === null ? "—" : `${String(r.pct).replace(".", ",")}%`);

/** The variant ahead on the reply rate (the main signal, B15); null on a tie or without touches on both. */
export function leaderOf(variants: Variant[]): string | null {
  const [a, b] = variants;
  if (!a || !b || a.replyRate.pct === null || b.replyRate.pct === null || a.replyRate.pct === b.replyRate.pct) return null;
  return a.replyRate.pct > b.replyRate.pct ? a.id : b.id;
}

export const smallSampleText = (e: Pick<Experiment, "variants">) =>
  `Amostra pequena: ${plural(e.variants.reduce((n, v) => n + v.ats, 0), "AT", "ATs")} no total. A diferença em ATs ainda pode ser acaso; use a taxa de resposta como sinal principal.`;

/** Variant without its own messages uses the current ones. */
export const messagesText = (v: Pick<Variant, "templates">) =>
  v.templates ? `${plural(v.templates, "mensagem própria", "mensagens próprias")} (Cadência e mensagens)` : "Mensagens atuais (padrão)";

export type Form = { name: string; description: string; startWeekId: string; endWeekId: string; A: string[]; B: string[] };
export const blankForm = (weeks: { id: string }[]): Form => ({ name: "", description: "", startWeekId: weeks[0]?.id ?? "", endWeekId: weeks[0]?.id ?? "", A: [], B: [] });
export const formOf = (e: Experiment): Form => ({
  name: e.name, description: e.description ?? "", startWeekId: e.startWeek.id, endWeekId: e.endWeek.id,
  A: e.variants.find((v) => v.label === "A")?.hunters.map((h) => h.memberId) ?? [],
  B: e.variants.find((v) => v.label === "B")?.hunters.map((h) => h.memberId) ?? [],
});

/** One variant per hunter: ticking a hunter in A takes them out of B. */
export function toggle(f: Form, label: "A" | "B", memberId: string): Form {
  const other = label === "A" ? "B" : "A";
  const on = f[label].includes(memberId);
  return { ...f, [label]: on ? f[label].filter((m) => m !== memberId) : [...f[label], memberId], [other]: f[other].filter((m) => m !== memberId) };
}

/** Body for the API, or the first problem to show. */
export function bodyOf(f: Form, weeks: { id: string; number: number }[]): { body: ExperimentInput } | { error: string } {
  if (!f.name.trim()) return { error: "Dê um nome ao teste." };
  const s = weeks.find((w) => w.id === f.startWeekId), e = weeks.find((w) => w.id === f.endWeekId);
  if (!s || !e) return { error: "Escolha a semana inicial e a final." };
  if (e.number < s.number) return { error: "A semana final deve ser igual ou posterior à inicial." };
  if (!f.A.length || !f.B.length) return { error: "Coloque ao menos um hunter em cada variante." };
  return { body: { name: f.name.trim(), description: f.description.trim() || null, startWeekId: s.id, endWeekId: e.id, variants: { A: f.A, B: f.B } } };
}

/** Hunters and ingressantes of the cycle (only they enter a test). */
export const prospectors = <P extends { roles: string[]; displayName: string }>(people: P[]) =>
  people.filter((p) => p.roles.some((r) => r === "HUNTER" || r === "INGRESSANTE")).sort((a, b) => a.displayName.localeCompare(b.displayName));

/** After saving: who still has weeks of the test without an allocation ("Ana (S10, S11)"). */
export function missingText(missing: Missing, nameOf: (id: string) => string): string | null {
  if (!missing.length) return null;
  const by = new Map<string, number[]>();
  for (const m of missing) by.set(m.memberId, [...(by.get(m.memberId) ?? []), m.weekNumber]);
  const list = [...by].map(([id, ns]) => `${nameOf(id)} (${ns.sort((a, b) => a - b).map(wk).join(", ")})`).join("; ");
  return `Ainda sem alocação: ${list}. Recebem a variante quando forem alocados.`;
}
