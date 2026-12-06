import type { ApproachStatus, AtStatus, CloseReason, ResponseKind } from "@/generated/prisma/enums";

// CSV exports (backup, B25; Google Sheets reads them with IMPORTDATA). Pure: rows in, text out.
// Dates in Brazilian format (São Paulo for timestamps), decimals with a comma.

const TZ = "America/Sao_Paulo";
const q = (v: unknown) => `"${String(v ?? "").replace(/"/g, '""')}"`;
export const toCsv = (rows: readonly (readonly unknown[])[]) => rows.map((r) => r.map(q).join(",")).join("\r\n") + "\r\n";

/** "2026-12-09" → "09/12/2026"; a Date (date-only column, UTC midnight) the same way. */
export const brDate = (d: Date | string | null | undefined) => {
  if (!d) return "";
  const s = typeof d === "string" ? d : d.toISOString();
  return `${s.slice(8, 10)}/${s.slice(5, 7)}/${s.slice(0, 4)}`;
};
/** Timestamp → "09/12/2026 14:30" in São Paulo. */
export const brDateTime = (d: Date | null | undefined) => {
  if (!d) return "";
  const p = Object.fromEntries(new Intl.DateTimeFormat("en-GB", { timeZone: TZ, day: "2-digit", month: "2-digit", year: "numeric", hour: "2-digit", minute: "2-digit", hourCycle: "h23" })
    .formatToParts(d).map((x) => [x.type, x.value]));
  return `${p.day}/${p.month}/${p.year} ${p.hour}:${p.minute}`;
};
export const dec = (v: number, digits = 2) => v.toFixed(digits).replace(".", ",");

const STATUS: Record<ApproachStatus, string> = { WAITING: "Aguardando início", IN_CADENCE: "Em cadência", CONVERSATION: "Em conversa", AT_BOOKED: "AT marcada", DONE: "Concluído", DISCARDED: "Descartado" };
const CLOSE: Record<CloseReason, string> = { CADENCE_FINISHED: "Fim da cadência", NEGATIVE_REPLY: "Resposta negativa", CONVERSATION_CLOSED: "Conversa encerrada", AT_BOOKED: "AT marcada", DISCARDED: "Descartado", CLOSED_BY_HUNTER: "Encerrado pelo hunter" };
const REPLY: Record<ResponseKind, string> = { POSITIVE: "Positiva", NEGATIVE: "Negativa" };
const AT: Record<AtStatus, string> = { SCHEDULED: "Marcada", DONE: "Realizada", NO_SHOW: "No-show", CANCELED: "Cancelada" };

export type ExportApproach = {
  cycle: string; hunter: string; status: ApproachStatus; currentRound: number; connectedOn: Date | null; cadenceStartOn: Date | null;
  importedAt: Date; closedAt: Date | null; closeReason: CloseReason | null;
  contact: { name: string; jobTitle: string; headline: string; phone: string | null; linkedinUrl: string | null; persona: string | null; company: string | null; sector: string | null; subsector: string | null };
  touches: { round: number; step: number; sentOn: Date | null; skipped: boolean; isLate: boolean }[];
  response: { kind: ResponseKind; respondedOn: Date; originStep: number | null } | null; // the latest round's
  at: { status: AtStatus; scheduledCurrent: Date } | null; // the latest
};

/** One row per approach (person × cycle); one column per cadence step with the current round's send date ("pulado" when skipped). */
export function contactsRows(approaches: readonly ExportApproach[], steps: readonly { step: number; label: string }[]): unknown[][] {
  const header = [
    "Ciclo", "Hunter", "Nome", "Cargo", "Headline", "Empresa", "Setor", "Subsetor", "Persona", "Telefone", "LinkedIn",
    "Status", "Rodada", "Conexão", "Início da cadência", ...steps.map((s) => `${s.label} enviada`), "Toques atrasados",
    "Resposta", "Respondeu em", "Toque da resposta", "AT", "Reunião", "Encerrado em", "Motivo", "Importado em",
  ];
  const rows = approaches.map((a) => {
    const round = a.touches.filter((t) => t.round === a.currentRound);
    const sent = (step: number) => { const t = round.find((x) => x.step === step); return !t ? "" : t.skipped ? "pulado" : brDate(t.sentOn); };
    return [
      a.cycle, a.hunter, a.contact.name, a.contact.jobTitle, a.contact.headline, a.contact.company ?? "sem empresa", a.contact.sector ?? "", a.contact.subsector ?? "", a.contact.persona ?? "",
      a.contact.phone ?? "", a.contact.linkedinUrl ?? "", STATUS[a.status], a.currentRound, brDate(a.connectedOn), brDate(a.cadenceStartOn),
      ...steps.map((s) => sent(s.step)), a.touches.filter((t) => t.isLate).length,
      a.response ? REPLY[a.response.kind] : "", brDate(a.response?.respondedOn), a.response?.originStep ?? "",
      a.at ? AT[a.at.status] : "", brDateTime(a.at?.scheduledCurrent), brDateTime(a.closedAt), a.closeReason ? CLOSE[a.closeReason] : "", brDateTime(a.importedAt),
    ];
  });
  return [header, ...rows];
}

type RankRow = { name: string; position: number; score: number; points: number; M: number; C: number; R: number; A: number; P: number; noShows: number };

/** Competição: the cycle ranking (sum of the weekly Notas). */
export function cycleRankingRows(cycle: string, ranking: readonly (RankRow & { weeks: number; weeksWon: number })[]): unknown[][] {
  return [
    ["Ciclo", "Posição", "Hunter", "Nota (soma)", "Pontos (soma)", "ATs marcadas (M)", "Na agenda (C)", "Realizadas (R)", "Aprofundamentos (A)", "Propostas (P)", "No-shows", "Semanas com eventos", "Semanas vencidas"],
    ...ranking.map((r) => [cycle, r.position, r.name, dec(r.score), dec(r.points), r.M, r.C, r.R, r.A, r.P, r.noShows, r.weeks, r.weeksWon]),
  ];
}

/** Competição: one row per hunter per week. */
export function weeklyRankingRows(cycle: string, weeks: readonly { number: number; monday: string; sunday: string; ranking: readonly (RankRow & { f: number })[] }[]): unknown[][] {
  return [
    ["Ciclo", "Semana", "Segunda", "Domingo", "Posição", "Hunter", "Nota", "Pontos", "F", "M", "C", "R", "A", "P", "No-shows"],
    ...weeks.flatMap((w) => w.ranking.map((r) => [cycle, `S${String(w.number).padStart(2, "0")}`, brDate(w.monday), brDate(w.sunday), r.position, r.name, dec(r.score), dec(r.points), dec(r.f, 3), r.M, r.C, r.R, r.A, r.P, r.noShows])),
  ];
}
