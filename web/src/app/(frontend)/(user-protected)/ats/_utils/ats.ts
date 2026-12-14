import type { AtCounts, AtEvent, AtItem, AtPeriod } from "../actions/ats";

// Pure helpers of the ATs screen (B5a). Timestamps are shown in São Paulo time.

const TZ = "America/Sao_Paulo";
const parts = (iso: string) => {
  const p = Object.fromEntries(new Intl.DateTimeFormat("en-GB", { timeZone: TZ, day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit", hourCycle: "h23" })
    .formatToParts(new Date(iso)).map((x) => [x.type, x.value]));
  return { dm: `${p.day}/${p.month}`, hm: `${p.hour}:${p.minute}` };
};

/** "28/11" in São Paulo. */
export const dayOf = (iso: string) => parts(iso).dm;
/** "28/11 às 09:30" in São Paulo. */
export const meetingOf = (iso: string) => { const p = parts(iso); return `${p.dm} às ${p.hm}`; };
/** "era 25/11" when the AT was moved (the first time it was booked for). */
export const wasLabel = (a: Pick<AtItem, "reschedules" | "scheduledOriginal">) => (a.reschedules > 0 ? `era ${dayOf(a.scheduledOriginal)}` : null);

/** "Lucas Ferreira · TransVale" from the linked contact, else the card title. */
export const prospectOf = (a: Pick<AtItem, "contact" | "prospectNameRaw" | "companyNameRaw">) => ({
  name: a.contact?.name ?? a.prospectNameRaw,
  company: a.contact?.company?.name ?? a.companyNameRaw ?? "sem empresa",
});

/** The hunter's name, or the login on the card when there's no member for it. */
export const hunterOf = (a: Pick<AtItem, "hunter" | "hunterRaw">) => a.hunter?.displayName ?? (a.hunterRaw ? `@${a.hunterRaw}` : null);
export const cnOf = (a: Pick<AtItem, "cn" | "cnRaw">) => a.cn?.displayName ?? (a.cnRaw ? `@${a.cnRaw}` : "—");

const ddmm = (ymd: string) => `${ymd.slice(8, 10)}/${ymd.slice(5, 7)}`;
/** "S08 · 16/11 a 22/11" or "Ciclo 26.2" (the header already shows the week; the screen shows the cycle line). */
export function periodTitle(p: AtPeriod): string {
  if (!p) return "Nenhum ciclo ativo";
  if (p.week) return `S${String(p.week.number).padStart(2, "0")} · ${ddmm(p.week.startsOn)} a ${ddmm(p.week.endsOn)}`;
  return `Ciclo ${p.cycle.code}`;
}

export const stripOf = (c: AtCounts) => [
  { label: "ATs marcadas", value: c.booked },
  { label: "Realizadas", value: c.done },
  { label: "No-show", value: c.noShow, alert: c.noShow > 0 },
  { label: "Remarcadas", value: c.rescheduled },
  { label: "Canceladas", value: c.canceled },
];

const ORIGIN: Record<string, string> = { SKILL: "pela skill", PIPEDRIVE_WEBHOOK: "pelo Pipedrive", PIPEDRIVE_SYNC: "pelo Pipedrive", APP: "na plataforma", IMPORT: "importada" };
export type EventTone = "neutral" | "li" | "ok" | "warn" | "danger";
export type EventKind = "booked" | "moved" | "done" | "noShow" | "canceled" | "reopened" | "stage";

/** Timeline row of an event: title, note (reason · origin), tone and icon kind. */
export function eventRow(e: AtEvent): { kind: EventKind; tone: EventTone; title: string; note: string; date: string } {
  const by = ORIGIN[e.origin] ?? e.origin.toLowerCase();
  const note = [e.reason, by].filter(Boolean).join(" · ");
  const date = dayOf(e.occurredAt);
  switch (e.type) {
    case "BOOKED": return { kind: "booked", tone: "li", title: `Marcada para ${e.newScheduledFor ? meetingOf(e.newScheduledFor) : "—"}`, note, date };
    case "RESCHEDULED": return { kind: "moved", tone: "warn", title: `Remarcada: ${e.previousScheduledFor ? meetingOf(e.previousScheduledFor) : "—"} → ${e.newScheduledFor ? meetingOf(e.newScheduledFor) : "—"}`, note, date };
    case "DONE": return { kind: "done", tone: "ok", title: "Realizada", note, date };
    case "NO_SHOW": return { kind: "noShow", tone: "danger", title: "No-show", note, date };
    case "CANCELED": return { kind: "canceled", tone: "neutral", title: "Cancelada", note, date };
    case "REOPENED": return { kind: "reopened", tone: "li", title: "Agendada de novo", note, date };
    case "PIPEDRIVE_STAGE": return { kind: "stage", tone: "neutral", title: `Etapa no Pipedrive: ${e.stageName ?? `etapa ${e.pipedriveStageId}`}`, note, date };
  }
}

/** B16a: ATs the LO took out of the queue without an approach. */
export const SOURCE_LABEL = { REFERRAL: "Indicação", EMAIL: "Marcada por e-mail" } as const satisfies Record<NonNullable<AtItem["externalSource"]>, string>;

export const atTypeLabel = (t: AtItem["type"]) => (t === "APROFUNDAMENTO" ? "AT de Aprofundamento" : "AT de Diagnóstico");
