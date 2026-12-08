import { ddmm, ddmmAt } from "@/lib/date-only";
import { fmtRate, fmtScore, type HunterScoreConfig } from "@/lib/outbound/hunter-score";
import type { Competition, CompetitionWeek, Counts, CycleRow } from "../actions/competicao";

// Pure text and rows of the Competição screen (B6d, prototype 5.13), unit-tested.

export const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;
export const wk = (n: number) => `S${String(n).padStart(2, "0")}`;
/** "S03 · 07/12 a 13/12" (Monday → Sunday: the Hunter da Semana week). */
export const weekName = (w: Pick<CompetitionWeek, "number" | "monday" | "sunday">) => `${wk(w.number)} · ${ddmm(w.monday)} a ${ddmm(w.sunday)}`;

/** The hero: the latest week that has a winner (the current one while it is running). */
export const heroWeek = (weeks: CompetitionWeek[]) => [...weeks].reverse().find((w) => w.winner) ?? null;

/** "3 ATs marcadas, 2 realizadas de 2, 1 aprofundamento" — only the steps that happened. */
export function countsLine(c: Counts) {
  const parts = [plural(c.M, "AT marcada", "ATs marcadas")];
  if (c.C) parts.push(`${c.R} de ${plural(c.C, "realizada", "realizadas")}`);
  if (c.A) parts.push(plural(c.A, "aprofundamento", "aprofundamentos"));
  if (c.P) parts.push(plural(c.P, "proposta", "propostas"));
  return parts.join(", ");
}

/** Cycle ranking with the bar width (share of the leader's Nota). */
export function rankingBars(rows: CycleRow[]) {
  const top = Math.max(0, ...rows.map((r) => r.score));
  return rows.map((r) => ({ ...r, pct: top > 0 ? Math.max(2, (r.score / top) * 100) : 0 }));
}

/** "2 semanas vencidas de 5" */
export const weeksLine = (r: Pick<CycleRow, "weeks" | "weeksWon">) => `${plural(r.weeksWon, "semana vencida", "semanas vencidas")} · pontuou em ${r.weeks}`;

/** The scoring panel: each constant with what it means. */
export function weightItems(c: HunterScoreConfig) {
  return [
    { key: "wM", value: fmtScore(c.wM), label: "por AT marcada (M)" },
    { key: "wR", value: fmtScore(c.wR), label: "por AT realizada (R)" },
    { key: "wA", value: fmtScore(c.wA), label: "por aprofundamento (A)" },
    { key: "wP", value: fmtScore(c.wP), label: "por proposta (P)" },
    { key: "tBar", value: fmtRate(c.tBar), label: `comparecimento esperado (F) · suavização K = ${fmtScore(c.k)}${c.capP === null ? "" : ` · até ${plural(c.capP, "proposta", "propostas")} por semana`}` },
  ];
}

export const FORMULA = "Nota = Pontos × F. Pontos = M·peso + R·peso + A·peso + P·peso. F compara o comparecimento da semana (realizadas ÷ agendadas, suavizado) com o esperado: acima dele a nota sobe, abaixo dele cai.";

/** Weights form ⇄ config. Decimal comma accepted; capP empty = no cap. */
export type WeightsForm = Record<keyof HunterScoreConfig, string>;
const str = (v: number) => String(v).replace(".", ",");
export const toForm = (c: HunterScoreConfig): WeightsForm => ({
  wM: str(c.wM), wR: str(c.wR), wA: str(c.wA), wP: str(c.wP), k: str(c.k), tBar: str(c.tBar), capP: c.capP === null ? "" : String(c.capP),
});
const num = (s: string) => (s.trim() === "" ? NaN : Number(s.trim().replace(",", ".")));
export function fromForm(f: WeightsForm): { config: HunterScoreConfig } | { error: string } {
  const c = { wM: num(f.wM), wR: num(f.wR), wA: num(f.wA), wP: num(f.wP), k: num(f.k), tBar: num(f.tBar) };
  if (Object.values(c).some((v) => !Number.isFinite(v) || v < 0)) return { error: "Preencha todos os pesos com números iguais ou maiores que zero." };
  if (c.tBar <= 0 || c.tBar > 1) return { error: "O comparecimento esperado fica entre 0 e 1 (ex.: 0,82)." };
  const capP = f.capP.trim() === "" ? null : num(f.capP);
  if (capP !== null && (!Number.isInteger(capP) || capP < 0)) return { error: "O limite de propostas é um número inteiro, ou vazio para sem limite." };
  return { config: { ...c, capP } };
}

/** CSV backups (A5c): leadership session; Sheets uses the token URL from the docs. */
export const csvLinks = (cycleId: string) => [
  { href: `/api/exports/ranking?view=ciclo&cycleId=${cycleId}`, label: "Ranking do ciclo (CSV)" },
  { href: `/api/exports/ranking?view=semanas&cycleId=${cycleId}`, label: "Ranking por semana (CSV)" },
];

export const hasData = (c: Competition) => c.weeks.some((w) => w.ranking.length > 0);

/** Where a week stands (A5e): frozen by the LO, past and still open, or running. */
export function weekStatus(w: Pick<CompetitionWeek, "closed" | "closable" | "partial">): { tone: "ok" | "warn" | "neutral"; text: string } {
  if (w.closed) return { tone: "ok", text: `Fechada${w.closed.by ? ` por ${w.closed.by}` : ""} em ${ddmmAt(w.closed.at)}: resultado oficial, não muda mais.` };
  if (w.closable) return { tone: "warn", text: "Semana passada, ainda aberta: o resultado muda até o LO fechar." };
  return { tone: "neutral", text: w.partial ? "Semana em andamento: a nota ainda muda." : "Semana aberta." };
}

/** The pending note, in the week's tense. */
export function pendingText(w: Pick<CompetitionWeek, "closed" | "pending">) {
  if (!w.pending) return null;
  return w.closed
    ? `${plural(w.pending, "AT estava sem resultado no fechamento e ficou", "ATs estavam sem resultado no fechamento e ficaram")} fora de agendadas e realizadas.`
    : `${plural(w.pending, "AT passada sem resultado fica", "ATs passadas sem resultado ficam")} fora de agendadas e realizadas até o resultado chegar.`;
}

/** Confirmation before freezing: what stays out for good. */
export const closeConfirmText = (w: Pick<CompetitionWeek, "number" | "pending">) =>
  `O ranking de ${wk(w.number)} fica congelado com os pesos atuais.${w.pending ? ` ${plural(w.pending, "AT ainda está", "ATs ainda estão")} sem resultado e ${w.pending === 1 ? "fica" : "ficam"} fora de agendadas e realizadas para sempre. Registre os desfechos antes, se puder.` : ""} Dá para reabrir enquanto o ciclo estiver aberto.`;

/** The week the table opens on: the latest one waiting for the LO to close it, else the latest week. */
export const defaultWeek = (weeks: Pick<CompetitionWeek, "weekId" | "closable">[]) =>
  [...weeks].reverse().find((w) => w.closable)?.weekId ?? weeks.at(-1)?.weekId ?? "";

/** Suffix in the week picker. */
export const weekTag = (w: Pick<CompetitionWeek, "closed" | "closable">) => (w.closed ? " · fechada" : w.closable ? " · aberta" : "");

/** A closed week computed with other weights than today's: say which (its Pontos and Nota used them). */
export function closedWeightsText(closed: { config: HunterScoreConfig } | null, current: HunterScoreConfig): string | null {
  if (!closed) return null;
  const c = closed.config;
  const same = (Object.keys(current) as (keyof HunterScoreConfig)[]).every((k) => c[k] === current[k]);
  if (same) return null;
  return `Pesos do fechamento: M ${fmtScore(c.wM)} · R ${fmtScore(c.wR)} · A ${fmtScore(c.wA)} · P ${fmtScore(c.wP)} · esperado ${fmtRate(c.tBar)}.`;
}
