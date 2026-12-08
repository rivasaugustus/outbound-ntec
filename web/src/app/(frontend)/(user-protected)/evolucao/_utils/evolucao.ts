import type { EvoHunter, EvoWeek, LotNumbers, Rate } from "../actions/evolucao";

// Pure numbers and text of Evolução (B6b), unit-tested.

const br = (v: number, d = 0) => v.toFixed(d).replace(".", ",");
export const wk = (n: number) => `S${String(n).padStart(2, "0")}`;
export const pct = (r: Rate, d = 1) => (r.pct === null ? "—" : `${br(r.pct, d)}%`);

/** Change of the last week vs the one before ("+2 vs. S07"); null with fewer than 2 weeks or no value. */
export function delta(values: (number | null)[], weeks: EvoWeek[], { upGood = true, unit = "", digits = 0 } = {}) {
  if (values.length < 2) return null;
  const a = values.at(-1), b = values.at(-2);
  if (a == null || b == null) return null;
  const prev = wk(weeks.at(-2)!.number), d = a - b;
  if (Math.abs(d) < 1e-9) return { text: `igual a ${prev}`, good: null };
  return { text: `${d > 0 ? "+" : "−"}${br(Math.abs(d), digits)}${unit} vs. ${prev}`, good: upGood ? d > 0 : d < 0 };
}

/** Header line of the AT chart: "meta batida em 3 de 7 semanas fechadas". */
export function targetLine(s: { targetMet: number; closedWithTarget: number }) {
  if (!s.closedWithTarget) return "nenhuma semana fechada com meta ainda";
  return `meta batida em ${s.targetMet} de ${s.closedWithTarget} ${s.closedWithTarget === 1 ? "semana fechada" : "semanas fechadas"}`;
}

/** The six small team charts: values per week. */
export const series = (weeks: EvoWeek[]) => ({
  labels: weeks.map((w) => wk(w.number)),
  ats: weeks.map((w) => w.ats), atGoal: weeks.map((w) => w.atTarget),
  companies: weeks.map((w) => w.companiesPerHunter), companyGoal: weeks.map((w) => w.companyTarget),
  onTime: weeks.map((w) => w.onTime.pct), late: weeks.map((w) => w.lateOpen),
  reply: weeks.map((w) => w.replyRate.pct), posToAt: weeks.map((w) => w.positiveToAt.pct), advanced: weeks.map((w) => w.advanced),
});

/** "Ver tabela": every number per week. */
export function tableRows(weeks: EvoWeek[]): { label: string; cells: string[] }[] {
  const n = (v: number | null, d = 0) => (v === null ? "—" : br(v, d));
  return [
    { label: "ATs marcadas", cells: weeks.map((w) => String(w.ats)) },
    { label: "Meta de ATs", cells: weeks.map((w) => n(w.atTarget)) },
    { label: "Empresas por hunter", cells: weeks.map((w) => n(w.companiesPerHunter, 1)) },
    { label: "Toques no dia", cells: weeks.map((w) => pct(w.onTime, 0)) },
    { label: "Atrasados no fim da semana", cells: weeks.map((w) => String(w.lateOpen)) },
    { label: "Taxa de resposta", cells: weeks.map((w) => `${pct(w.replyRate)} (${w.replyRate.n}/${w.replyRate.d})`) },
    { label: "Positiva → AT", cells: weeks.map((w) => `${pct(w.positiveToAt, 0)} (${w.positiveToAt.n}/${w.positiveToAt.d})`) },
    { label: "Avançaram", cells: weeks.map((w) => String(w.advanced)) },
  ];
}

export type HunterMetric = "onTime" | "companies" | "ats";
export const HUNTER_METRIC: Record<HunterMetric, { title: string; unit: string; fmt: (v: number) => string; yMin: number; yMax?: number }> = {
  onTime: { title: "% de toques no dia", unit: "no dia", fmt: (v) => `${br(v)}%`, yMin: 0, yMax: 100 },
  companies: { title: "Empresas por semana", unit: "empresas", fmt: (v) => br(v), yMin: 0 },
  ats: { title: "ATs por semana", unit: "ATs", fmt: (v) => br(v), yMin: 0 },
};

/** Small multiples share one scale: the max over every hunter (companies: hunters with the target only). */
export function hunterRows(hunters: EvoHunter[], metric: HunterMetric) {
  const rows = (metric === "companies" ? hunters.filter((h) => h.prospects) : hunters).map((h) => ({ ...h, values: h[metric] as (number | null)[] }));
  const top = Math.max(1, ...rows.flatMap((r) => r.values.filter((v): v is number => v !== null)));
  return { rows, yMax: HUNTER_METRIC[metric].yMax ?? Math.ceil(top * 1.15) };
}

/** "Por lote": the columns of one lot row (team or hunter). */
export const LOT_COLUMNS = ["Empresas", "Contatos", "Contatos/empresa", "Toques", "Resposta", "Positivas", "ATs", "Contato → AT"] as const;
export function lotCells(l: LotNumbers): string[] {
  return [
    String(l.companies), String(l.contacts), l.contactsPerCompany === null ? "—" : br(l.contactsPerCompany, 1), String(l.sent),
    `${pct(l.replyRate)} (${l.replies})`, String(l.positive), String(l.ats), pct(l.contactToAt),
  ];
}
