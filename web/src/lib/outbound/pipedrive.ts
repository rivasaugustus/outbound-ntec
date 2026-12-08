import type { AtEventType, AtStatus } from "@/generated/prisma/enums";

// Pure rules of the Pipedrive integration (A4b): from an AT's card (deal) and tasks (activities),
// which events its log is missing. The server fetches the current state (webhook or daily sync) and
// writes what `eventsFromPipedrive` returns; each event carries a unique `pipedriveRef`, so running
// again with the same state writes nothing. Ported from the old app (siteProspec-o
// src/lib/pipedrive.ts), with the hardcoded NTec ids moved to config (org_config + pipedrive_stage).
//
// How the NTec uses Pipedrive (criar-card skill):
//   - the card starts at the "AT Diag. Agendada" stage; the stages after it (by sort) only exist
//     once the AT happened;
//   - the AT task has subject "AT - 16h30 @hunter", lasts the whole day (no due_time) and the time
//     is in the subject;
//   - the task's native "Resultado" (outcome) says how it went: Concluído, Reagendado, Não
//     compareceu or Cancelado.

export type PipedriveConfig = {
  atStageId: number;
  /** Stages where the diagnostic AT already happened (sort after the AT stage). */
  afterAtStages: ReadonlySet<number>;
  stageNames: ReadonlyMap<number, string>;
  /** Option ids of the activities' "Resultado" field (labels are understood too). */
  outcomes: { done: number | null; rescheduled: number | null; noShow: number | null; canceled: number | null };
};

export type PdDeal = { id: number; stage_id: number; status: string; lost_reason?: string | null; update_time?: string | null; stage_change_time?: string | null; lost_time?: string | null };
export type PdActivity = {
  id: number; subject: string | null; type?: string | null; due_date: string | null; due_time?: string | null; done: boolean; is_deleted?: boolean | null;
  add_time?: string | null; update_time?: string | null; marked_as_done_time?: string | null;
  /** Option id; some answers bring `{ id, label }` or just the label. */
  outcome?: number | string | { id?: number; label?: string } | null;
};

/** What the integration needs to know of the AT. `savedTaskId` = its at_pipedrive_activity of kind "at". */
export type AtState = { status: AtStatus; scheduledCurrent: Date; pipedriveStageId: number | null; savedTaskId: number | null };

export type PipedriveEvent = {
  type: Exclude<AtEventType, "BOOKED">; occurredAt: Date; previousScheduledFor: Date | null; newScheduledFor: Date | null;
  reason: string | null; pipedriveStageId: number | null; pipedriveRef: string;
};

/** Pipedrive dates: v2 sends ISO with Z; v1 sent "2026-11-18 13:41:19" in UTC. */
export function isoFromPipedrive(t: string | null | undefined): string | null {
  if (!t) return null;
  const s = t.includes("T") ? t : `${t.replace(" ", "T")}Z`;
  return Number.isNaN(Date.parse(s)) ? null : new Date(s).toISOString();
}

const isAtTask = (a: PdActivity) => !a.is_deleted && /^\s*AT\s*[-–—]/i.test(a.subject ?? "");

/**
 * The AT task on the card: among subjects "AT - ...", the newest open one; with none open, the newest
 * (a skill reschedule creates another when the old one was done). No recognizable subject → the task
 * saved on the AT.
 */
export function atTask(acts: readonly PdActivity[], savedId: number | null): PdActivity | null {
  const of = acts.filter(isAtTask);
  const newest = (l: PdActivity[]) => [...l].sort((a, b) => (b.add_time ?? "").localeCompare(a.add_time ?? "") || b.id - a.id)[0] ?? null;
  return newest(of.filter((a) => !a.done)) ?? newest(of) ?? acts.find((a) => a.id === savedId && !a.is_deleted) ?? null;
}

const hhmmIn = (d: Date, timezone: string) => d.toLocaleTimeString("pt-BR", { timeZone: timezone, hour: "2-digit", minute: "2-digit", hourCycle: "h23" });

/**
 * The AT's time from the task, in Brasília (ISO with -03:00): the day is due_date and the time comes
 * from the subject ("AT - 9h30 @..."); without it, from due_time (UTC in Pipedrive); without either,
 * the AT's current time. No due_date → null.
 */
export function taskTime(a: PdActivity, current: Date, timezone = "America/Sao_Paulo"): string | null {
  if (!a.due_date || !/^\d{4}-\d{2}-\d{2}$/.test(a.due_date)) return null;
  const m = /AT\s*[-–—]\s*(\d{1,2})\s*h\s*(\d{2})?/i.exec(a.subject ?? "");
  let hhmm: string;
  if (m && Number(m[1]) < 24 && Number(m[2] ?? 0) < 60) hhmm = `${m[1].padStart(2, "0")}:${m[2] ?? "00"}`;
  else if (a.due_time && /^\d{2}:\d{2}/.test(a.due_time)) hhmm = hhmmIn(new Date(`${a.due_date}T${a.due_time.slice(0, 5)}:00Z`), timezone);
  else hhmm = hhmmIn(current, timezone);
  return `${a.due_date}T${hhmm}:00-03:00`;
}

const LABELS: Record<string, keyof PipedriveConfig["outcomes"]> = { concluido: "done", reagendado: "rescheduled", "nao compareceu": "noShow", cancelado: "canceled" };

/** Which outcome the task has, by option id or label. */
export function outcomeOf(o: PdActivity["outcome"], cfg: PipedriveConfig["outcomes"]): keyof PipedriveConfig["outcomes"] | null {
  if (o == null) return null;
  if (typeof o === "object") return typeof o.id === "number" ? outcomeOf(o.id, cfg) : o.label ? outcomeOf(o.label, cfg) : null;
  if (typeof o === "number" || /^\d+$/.test(o.trim())) {
    const n = Number(o);
    return (Object.keys(cfg) as (keyof typeof cfg)[]).find((k) => cfg[k] === n) ?? null;
  }
  return LABELS[o.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase().trim()] ?? null;
}

const OUTCOME_EVENT = { done: ["DONE", null], noShow: ["NO_SHOW", null], canceled: ["CANCELED", "Cancelada no Pipedrive"] } as const;

/**
 * Events the log is missing for the AT to reflect Pipedrive. Outcome priority: the AT task's
 * "Resultado"; then the card at a stage after the AT (done); then the card lost still at the AT
 * stage (after the meeting time: done, it didn't advance; before it: canceled). An open task with another date/time is a reschedule (also after a no-show).
 * With none of these, an open card at a stage before the AT reopens it (back to scheduled, same
 * time): the card went back in the funnel. Each event carries the moment of the change in its ref,
 * so moving forward and back several times logs each time.
 */
export function eventsFromPipedrive(at: AtState, deal: PdDeal, acts: readonly PdActivity[], cfg: PipedriveConfig, timezone = "America/Sao_Paulo"): PipedriveEvent[] {
  const out: PipedriveEvent[] = [];
  const dealAt = isoFromPipedrive(deal.update_time) ?? new Date(0).toISOString();
  const base = { previousScheduledFor: null, newScheduledFor: null, reason: null, pipedriveStageId: null };

  if (deal.stage_id !== at.pipedriveStageId) {
    const when = isoFromPipedrive(deal.stage_change_time) ?? dealAt;
    out.push({ ...base, type: "PIPEDRIVE_STAGE", occurredAt: new Date(when), pipedriveStageId: deal.stage_id, pipedriveRef: `deal:${deal.id}:etapa:${deal.stage_id}:${when}` });
  }

  const task = atTask(acts, at.savedTaskId);
  const taskAt = isoFromPipedrive(task?.marked_as_done_time) ?? isoFromPipedrive(task?.update_time) ?? dealAt;

  // reschedule: open task with another time
  if (task && !task.done) {
    const time = taskTime(task, at.scheduledCurrent, timezone);
    if (time && Date.parse(time) !== at.scheduledCurrent.getTime()) {
      out.push({
        ...base, type: "RESCHEDULED", occurredAt: new Date(isoFromPipedrive(task.update_time) ?? dealAt), previousScheduledFor: at.scheduledCurrent,
        newScheduledFor: new Date(time), reason: "Remarcada no Pipedrive", pipedriveRef: `act:${task.id}:horario:${time}`,
      });
      return out; // reopened AT: the card's old outcome doesn't apply to the new time
    }
  }

  let outcome: { type: PipedriveEvent["type"]; ref: string; when: string; reason: string | null } | null = null;
  const result = task ? outcomeOf(task.outcome, cfg.outcomes) : null;
  const resultId = result ? cfg.outcomes[result] ?? result : null;
  if (task && result && result !== "rescheduled") {
    const [type, reason] = OUTCOME_EVENT[result];
    outcome = { type, ref: `act:${task.id}:resultado:${resultId}:${taskAt}`, when: taskAt, reason };
  } else if (cfg.afterAtStages.has(deal.stage_id)) {
    const when = isoFromPipedrive(deal.stage_change_time) ?? dealAt;
    outcome = { type: "DONE", ref: `deal:${deal.id}:realizada:${deal.stage_id}:${when}`, when, reason: null };
  } else if (deal.status === "lost" && deal.stage_id === cfg.atStageId) {
    // user decision 2026-12-08: a card lost after the meeting time = the AT happened and didn't
    // advance (done; Q10 counts it as not advanced); lost before the meeting = canceled
    const when = isoFromPipedrive(deal.lost_time) ?? dealAt;
    const why = deal.lost_reason ? `Card perdido: ${deal.lost_reason}` : "Card perdido no Pipedrive";
    outcome = Date.parse(when) >= at.scheduledCurrent.getTime()
      ? { type: "DONE", ref: `deal:${deal.id}:perdido-realizada:${when}`, when, reason: `${why} (não avançou)` }
      : { type: "CANCELED", ref: `deal:${deal.id}:perdido:${when}`, when, reason: why };
  }

  // an open card back before the AT (e.g. from "AT Diag. Realizada" to "AT Diag. Agendada"), no
  // Resultado on the task: the AT is scheduled again, same time
  if (!outcome && at.status !== "SCHEDULED" && deal.status === "open" && !cfg.afterAtStages.has(deal.stage_id)) {
    const when = isoFromPipedrive(deal.stage_change_time) ?? dealAt;
    const stage = cfg.stageNames.get(deal.stage_id) ?? `etapa ${deal.stage_id}`;
    outcome = { type: "REOPENED", ref: `deal:${deal.id}:reaberta:${deal.stage_id}:${when}`, when, reason: `Card voltou para ${stage} no Pipedrive` };
  }

  const statusOf = outcome?.type === "REOPENED" ? "SCHEDULED" : outcome?.type;
  if (outcome && statusOf !== at.status) out.push({ ...base, type: outcome.type, occurredAt: new Date(outcome.when), reason: outcome.reason, pipedriveRef: outcome.ref });
  return out;
}

/** The card a Pipedrive webhook is about (v1 and v2 formats), or null. */
export function dealFromWebhook(body: unknown): number | null {
  if (!body || typeof body !== "object") return null;
  const b = body as Record<string, unknown>;
  const meta = (b["meta"] ?? {}) as Record<string, unknown>;
  const entity = String(meta["entity"] ?? meta["object"] ?? "");
  const data = (b["data"] ?? b["current"] ?? {}) as Record<string, unknown>;
  const previous = (b["previous"] ?? {}) as Record<string, unknown>;
  const num = (v: unknown) => (typeof v === "number" && v > 0 ? v : Number(v) > 0 ? Number(v) : null);
  if (entity === "deal") return num(meta["entity_id"] ?? meta["id"] ?? data["id"]);
  return num(data["deal_id"]) ?? num(previous["deal_id"]);
}

/** "action.entity" of a webhook, for the log. */
export function webhookEventName(body: unknown): string | null {
  const meta = ((body as Record<string, unknown> | null)?.["meta"] ?? {}) as Record<string, unknown>;
  return [meta["action"], meta["entity"] ?? meta["object"]].filter(Boolean).join(".") || null;
}

/** Config from org_config + pipedrive_stage. Without the AT stage there is no safe sync (every card would look "before the AT"). */
export function pipedriveConfig(
  stages: readonly { stageId: number; name: string; sort: number; funnelStage: string }[],
  fieldKeys: unknown,
): PipedriveConfig {
  const at = stages.find((s) => s.funnelStage === "AT_DIAGNOSTICO_MARCADA");
  if (!at) throw new Error("Etapa AT_DIAGNOSTICO_MARCADA não configurada em pipedrive_stage");
  const o = ((fieldKeys as Record<string, unknown> | null)?.["activityOutcomes"] ?? {}) as Record<string, unknown>;
  const id = (v: unknown) => (typeof v === "number" ? v : null);
  return {
    atStageId: at.stageId,
    afterAtStages: new Set(stages.filter((s) => s.sort > at.sort).map((s) => s.stageId)),
    stageNames: new Map(stages.map((s) => [s.stageId, s.name])),
    outcomes: { done: id(o["done"]), rescheduled: id(o["rescheduled"]), noShow: id(o["noShow"]), canceled: id(o["canceled"]) },
  };
}
