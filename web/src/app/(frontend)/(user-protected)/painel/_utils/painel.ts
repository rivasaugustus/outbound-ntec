import { ddmm } from "@/lib/date-only";
import type { FullPanel, Pace, PanelHunter, PanelWeek, Rate, ReplyRow } from "../actions/painel";

// Pure text and rows of the Painel semanal (B6a), unit-tested.

const br = (v: number, d = 1) => v.toFixed(d).replace(".", ",");
/** "12,5%" or "—" without a base. */
export const pctOf = (r: Rate) => (r.pct === null ? "—" : `${br(r.pct)}%`);
export const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;

/** "S03 · 07/12 a 11/12" */
export const weekLabel = (w: Pick<PanelWeek, "number" | "startsOn" | "endsOn">) => `S${String(w.number).padStart(2, "0")} · ${ddmm(w.startsOn)} a ${ddmm(w.endsOn)}`;

/** The week picker: most recent first, the week of today marked. */
export const weekOptions = (weeks: PanelWeek[], today: string) =>
  [...weeks].reverse().map((w) => ({ id: w.id, number: w.number, label: `${weekLabel(w)}${w.startsOn <= today && today <= w.endsOn ? " (atual)" : ""}` }));

/** The pace card: headline and the rhythm line. */
export function paceText(p: Pace, closed = false) {
  if (p.target === null) return { title: plural(p.done, "AT na semana", "ATs na semana"), detail: closed ? "Esta semana não teve meta de ATs." : "O LO ainda não definiu a meta desta semana. Os números continuam contando." };
  if (p.missing === 0) return { title: "Meta batida", detail: `${plural(p.done, "AT", "ATs")} de ${p.target}.` };
  // a week already over (chosen in the picker): how it ended, no "days left"
  if (closed) return { title: `${p.done} de ${p.target} ATs`, detail: `Faltaram ${plural(p.missing ?? 0, "AT", "ATs")} para a meta.${p.perDay === null ? "" : ` Ritmo: ${br(p.perDay)} ATs por dia útil.`}` };
  const title = `Faltam ${p.missing} · ${plural(p.left, "dia útil", "dias úteis")}`;
  const rhythm = p.perDay === null ? "Ainda sem ritmo: a semana começou hoje." : `Ritmo da semana: ${br(p.perDay)} ATs por dia útil.`;
  const need = p.neededPerDay === null ? "" : ` Para bater a meta, ${br(p.neededPerDay)} por dia.`;
  return { title, detail: rhythm + need };
}

/** A week already over: who sent touches late during it, most late first. */
export const weekLateRows = (hunters: PanelHunter[]) => hunters.filter((h) => h.lateTouches > 0).sort((a, b) => b.lateTouches - a.lateTouches || a.name.localeCompare(b.name));

/** Late hunters first, worst on top (prototype "Quem está atrasado"). */
export const lateRows = (hunters: PanelHunter[]) => hunters.filter((h) => h.lateToday > 0).sort((a, b) => b.lateToday - a.lateToday || a.name.localeCompare(b.name));

export const SEVERITY = { high: { label: "Alta", tone: "danger" }, medium: { label: "Média", tone: "warn" }, low: { label: "Baixa", tone: "outline" } } as const;

/** % on time below 80 is flagged (prototype). */
export const onTimeLow = (r: Rate) => r.pct !== null && r.pct < 80;

export type RateBy = "step" | "channel" | "template";
const CHANNEL: Record<string, string> = { LINKEDIN: "LinkedIn", WHATSAPP: "WhatsApp", EMAIL: "E-mail", CALL: "Ligação" };

/** Rows of the reply-rate table for the chosen grouping. */
export function rateRows(rates: FullPanel["rates"], by: RateBy): (ReplyRow & { key: string; label: string })[] {
  if (by === "step") return rates.byStep.map((r) => ({ ...r, key: `s${r.step}`, label: r.label }));
  if (by === "channel") return rates.byChannel.map((r) => ({ ...r, key: r.channel, label: CHANNEL[r.channel] ?? r.channel }));
  return rates.byTemplate.map((r) => ({ ...r, key: r.templateId, label: r.version && r.version > 1 ? `${r.code} v${r.version}` : r.code }));
}
/** Bar width on a 0–20% scale (prototype). */
export const barWidth = (r: Rate) => Math.min(100, Math.max(0, (r.pct ?? 0) * 5));

/** "Destaques do ciclo": what converts most, with the volume. */
export function highlights(p: FullPanel): { label: string; value: string; detail: string }[] {
  const out: { label: string; value: string; detail: string }[] = [];
  const { sector, persona } = p.conversion.top;
  if (sector) out.push({ label: "Setor que mais converte", value: sector.label, detail: `${pctOf(sector.rate)} · ${sector.ats} de ${sector.positive} positivas` });
  if (persona) out.push({ label: "Persona que mais converte", value: persona.label, detail: `${pctOf(persona.rate)} · ${persona.ats} de ${persona.positive} positivas` });
  const step = [...p.rates.byStep].filter((r) => r.sent >= 20).sort((a, b) => (b.replies.pct ?? 0) - (a.replies.pct ?? 0))[0];
  if (step) out.push({ label: "Toque com mais resposta", value: step.label, detail: `${pctOf(step.replies)} · ${step.replies.n} de ${step.sent}` });
  out.push({ label: "Prospect → AT no ciclo", value: pctOf(p.conversion.prospectToAt), detail: `${p.conversion.prospectToAt.n} de ${p.conversion.prospectToAt.d}` });
  return out;
}

/** Header numbers: ATs vs target, missing + days, late touches now. */
export function headerStats(p: FullPanel) {
  const late = p.hunters.reduce((s, h) => s + h.lateToday, 0);
  const lateInWeek = p.hunters.reduce((s, h) => s + h.lateTouches, 0);
  return { ats: p.pace.done, target: p.pace.target, missing: p.pace.missing, left: p.pace.left, late, lateInWeek };
}

/** Lote (user decision 2026-12-08): what the week imported, by the lot of each contact's company. */
export function importsText(i: { total: number; fromPreviousLot: number; fromThisWeek: number; older: number; noLot: number }, previous: number | null) {
  if (!i.total) return "Nenhum contato importado nesta semana ainda.";
  const wk = (n: number) => `S${String(n).padStart(2, "0")}`;
  const parts = [
    previous !== null && i.fromPreviousLot ? `${i.fromPreviousLot} do lote ${wk(previous)}` : null,
    i.fromThisWeek ? `${i.fromThisWeek} de empresas desta semana` : null,
    i.older ? `${i.older} de lotes mais antigos` : null,
    i.noLot ? `${i.noLot} sem lote (sem empresa ou sem prospecção)` : null,
  ].filter(Boolean);
  return `${plural(i.total, "contato importado", "contatos importados")} nesta semana: ${parts.join(", ")}.`;
}
