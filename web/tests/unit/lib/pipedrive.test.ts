import { describe, expect, it } from "vitest";
import {
  atTask, dealFromWebhook, eventsFromPipedrive, isoFromPipedrive, outcomeOf, pipedriveConfig, taskTime, webhookEventName,
  type AtState, type PdActivity, type PdDeal,
} from "@/lib/outbound/pipedrive";

// Golden tests ported from the old app (siteProspec-o src/lib/pipedrive.test.ts). Real API v2 shape
// (card 94331 and its tasks, created by the criar-card skill). Config = the NTec seed.
const CFG = pipedriveConfig(
  [
    { stageId: 108, name: "AT Diag. Agendada", sort: 1, funnelStage: "AT_DIAGNOSTICO_MARCADA" },
    { stageId: 31, name: "AT Diag. Realizada", sort: 2, funnelStage: "AT_DIAGNOSTICO_REALIZADA" },
    { stageId: 33, name: "AT Aprof. Marcada", sort: 3, funnelStage: "AT_APROFUNDAMENTO_MARCADA" },
    { stageId: 34, name: "Proposta Agendada", sort: 4, funnelStage: "PROPOSTA_AGENDADA" },
    { stageId: 35, name: "Negociação", sort: 5, funnelStage: "NEGOCIACAO" },
    { stageId: 36, name: "Aprov. Verbal (Contrato)", sort: 6, funnelStage: "APROVACAO_VERBAL" },
  ],
  { activityOutcomes: { done: 663, rescheduled: 664, noShow: 665, canceled: 666 } },
);
const DEAL: PdDeal = { id: 94331, stage_id: 108, status: "open", lost_reason: null, update_time: "2026-11-18T13:41:19Z", stage_change_time: null, lost_time: null };
const TP1: PdActivity = {
  id: 160209, subject: "LinkedIn - TP1 confirmação", type: "mensagem", add_time: "2026-11-16T22:33:56Z", update_time: "2026-11-17T11:08:14Z",
  due_date: "2026-11-16", due_time: null, done: true, marked_as_done_time: "2026-11-17T11:08:14Z", outcome: null,
};
const TASK_AT: PdActivity = {
  id: 160212, subject: "AT - 16h30 @enzo.camargos", type: "meeting", is_deleted: false, add_time: "2026-11-16T22:34:03Z", update_time: "2026-11-16T22:34:03Z",
  due_date: "2026-11-18", due_time: null, done: false, marked_as_done_time: null, outcome: null,
};
// 18/11 16:30 in Brasília, no known stage yet
const AT: AtState = { status: "SCHEDULED", scheduledCurrent: new Date("2026-11-18T19:30:00+00:00"), pipedriveStageId: null, savedTaskId: 160212 };
const iso = (e: { occurredAt: Date }) => e.occurredAt.toISOString();

describe("reading Pipedrive", () => {
  it("v2 and v1 dates become ISO in UTC", () => {
    expect(isoFromPipedrive("2026-11-18T13:41:19Z")).toBe("2026-11-18T13:41:19.000Z");
    expect(isoFromPipedrive("2026-11-18 13:41:19")).toBe("2026-11-18T13:41:19.000Z");
    expect(isoFromPipedrive(null)).toBeNull();
    expect(isoFromPipedrive("ontem")).toBeNull();
  });
  it("finds the AT task by subject, preferring the newest open one", () => {
    expect(atTask([TP1, TASK_AT], null)?.id).toBe(160212);
    const done = { ...TASK_AT, done: true };
    const fresh = { ...TASK_AT, id: 170000, add_time: "2026-11-19T10:00:00Z" };
    expect(atTask([done, fresh], 160212)?.id).toBe(170000);
    expect(atTask([done], 160212)?.id).toBe(160212);
    expect(atTask([{ ...TASK_AT, is_deleted: true }], 1)).toBeNull();
    expect(atTask([{ ...TASK_AT, subject: "Reunião com Júlio" }], 160212)?.id).toBe(160212);
  });
  it("time from the task's date and the subject's hour, in Brasília", () => {
    expect(taskTime(TASK_AT, AT.scheduledCurrent)).toBe("2026-11-18T16:30:00-03:00");
    expect(taskTime({ ...TASK_AT, subject: "AT - 9h @x" }, AT.scheduledCurrent)).toBe("2026-11-18T09:00:00-03:00");
    expect(taskTime({ ...TASK_AT, subject: "AT", due_time: "13:00:00" }, AT.scheduledCurrent)).toBe("2026-11-18T10:00:00-03:00");
    expect(taskTime({ ...TASK_AT, subject: "AT", due_date: "2026-11-25" }, AT.scheduledCurrent)).toBe("2026-11-25T16:30:00-03:00");
    expect(taskTime({ ...TASK_AT, due_date: null }, AT.scheduledCurrent)).toBeNull();
  });
  it("outcome in any format", () => {
    expect(outcomeOf(665, CFG.outcomes)).toBe("noShow");
    expect(outcomeOf("663", CFG.outcomes)).toBe("done");
    expect(outcomeOf({ id: 666, label: "Cancelado" }, CFG.outcomes)).toBe("canceled");
    expect(outcomeOf("Não compareceu", CFG.outcomes)).toBe("noShow");
    expect(outcomeOf({ label: "Concluído" }, CFG.outcomes)).toBe("done");
    expect(outcomeOf(null, CFG.outcomes)).toBeNull();
    expect(outcomeOf("Sem resposta", CFG.outcomes)).toBeNull();
  });
  it("webhook card in v1 and v2 formats; event name", () => {
    expect(dealFromWebhook({ meta: { entity: "deal", entity_id: "94331" }, data: {} })).toBe(94331);
    expect(dealFromWebhook({ meta: { entity: "activity", entity_id: 1 }, data: { deal_id: 94331 } })).toBe(94331);
    expect(dealFromWebhook({ meta: { object: "deal", id: 94331 }, current: { id: 94331 } })).toBe(94331);
    expect(dealFromWebhook({ meta: { object: "activity" }, current: null, previous: { deal_id: 7 } })).toBe(7);
    expect(dealFromWebhook({ meta: { entity: "person", entity_id: 3 }, data: {} })).toBeNull();
    expect(dealFromWebhook("lixo")).toBeNull();
    expect(webhookEventName({ meta: { action: "change", entity: "deal" } })).toBe("change.deal");
    expect(webhookEventName(null)).toBeNull();
  });
  it("config: refuses without the AT stage; outcomes optional (labels still work)", () => {
    expect(() => pipedriveConfig([], {})).toThrow(/AT_DIAGNOSTICO_MARCADA/);
    const c = pipedriveConfig([{ stageId: 108, name: "x", sort: 1, funnelStage: "AT_DIAGNOSTICO_MARCADA" }], {});
    expect(c.outcomes).toEqual({ done: null, rescheduled: null, noShow: null, canceled: null });
    expect(outcomeOf("Concluído", c.outcomes)).toBe("done");
  });
});

describe("eventsFromPipedrive", () => {
  const ev = (at: Partial<AtState>, deal: Partial<PdDeal>, acts: PdActivity[]) => eventsFromPipedrive({ ...AT, ...at }, { ...DEAL, ...deal }, acts, CFG);

  it("real state, nothing changed: only logs the card's stage the first time", () => {
    expect(ev({}, {}, [TP1, TASK_AT])).toEqual([{
      type: "PIPEDRIVE_STAGE", occurredAt: new Date("2026-11-18T13:41:19.000Z"), previousScheduledFor: null, newScheduledFor: null, reason: null,
      pipedriveStageId: 108, pipedriveRef: "deal:94331:etapa:108:2026-11-18T13:41:19.000Z",
    }]);
    expect(ev({ pipedriveStageId: 108 }, {}, [TP1, TASK_AT])).toEqual([]);
  });
  it("task moved to another day and time = reschedule", () => {
    const moved = { ...TASK_AT, type: "reuniao_remarcada", subject: "AT - 10h @enzo.camargos", due_date: "2026-11-24", update_time: "2026-11-18T20:00:00Z" };
    expect(ev({ pipedriveStageId: 108 }, {}, [moved])).toEqual([{
      type: "RESCHEDULED", occurredAt: new Date("2026-11-18T20:00:00.000Z"), previousScheduledFor: AT.scheduledCurrent, newScheduledFor: new Date("2026-11-24T10:00:00-03:00"),
      reason: "Remarcada no Pipedrive", pipedriveStageId: null, pipedriveRef: "act:160212:horario:2026-11-24T10:00:00-03:00",
    }]);
  });
  it("rescheduling after a no-show reopens the AT", () => {
    const fresh = { ...TASK_AT, id: 170000, due_date: "2026-11-26", add_time: "2026-11-19T10:00:00Z" };
    const old = { ...TASK_AT, done: true, outcome: 665 };
    expect(ev({ status: "NO_SHOW", pipedriveStageId: 108 }, {}, [old, fresh]).map((e) => [e.type, e.newScheduledFor?.toISOString()])).toEqual([["RESCHEDULED", "2026-11-26T19:30:00.000Z"]]);
  });
  it("the task's Resultado decides the outcome", () => {
    const done = (outcome: number) => ({ ...TASK_AT, done: true, outcome, marked_as_done_time: "2026-11-18T20:10:00Z" });
    const only = (outcome: number, status: AtState["status"] = "SCHEDULED") => ev({ status, pipedriveStageId: 108 }, {}, [done(outcome)]).map((e) => [e.type, iso(e), e.pipedriveRef]);
    expect(only(663)).toEqual([["DONE", "2026-11-18T20:10:00.000Z", "act:160212:resultado:663:2026-11-18T20:10:00.000Z"]]);
    expect(only(665)).toEqual([["NO_SHOW", "2026-11-18T20:10:00.000Z", "act:160212:resultado:665:2026-11-18T20:10:00.000Z"]]);
    expect(only(666)).toEqual([["CANCELED", "2026-11-18T20:10:00.000Z", "act:160212:resultado:666:2026-11-18T20:10:00.000Z"]]);
    expect(only(665, "NO_SHOW")).toEqual([]);
    expect(only(664)).toEqual([]); // "Reagendado" alone changes nothing: the new date does
  });
  it("card at a stage after the AT = done; the task's Resultado beats the stage", () => {
    const r = ev({ pipedriveStageId: 108 }, { stage_id: 31, stage_change_time: "2026-11-18T21:00:00Z" }, [{ ...TASK_AT, done: true }]);
    expect(r.map((e) => [e.type, e.pipedriveStageId, e.pipedriveRef])).toEqual([
      ["PIPEDRIVE_STAGE", 31, "deal:94331:etapa:31:2026-11-18T21:00:00.000Z"],
      ["DONE", null, "deal:94331:realizada:31:2026-11-18T21:00:00.000Z"],
    ]);
    expect(ev({ pipedriveStageId: 31 }, { stage_id: 31 }, [{ ...TASK_AT, done: true, outcome: 665 }]).map((e) => e.type)).toEqual(["NO_SHOW"]);
  });
  it("card lost still at the AT stage before the meeting time cancels, with the loss reason", () => {
    const r = ev({ pipedriveStageId: 108 }, { status: "lost", lost_reason: "Timing", lost_time: "2026-11-17T12:00:00Z" }, [{ ...TASK_AT, done: true }]);
    expect(r).toEqual([expect.objectContaining({ type: "CANCELED", reason: "Card perdido: Timing", occurredAt: new Date("2026-11-17T12:00:00.000Z") })]);
  });
  it("card lost at the AT stage after the meeting time = done and didn't advance (also fixes an AT canceled by the old rule)", () => {
    const lost = { status: "lost", lost_reason: "Sem orçamento", lost_time: "2026-11-19T15:00:00Z" };
    const r = ev({ pipedriveStageId: 108 }, lost, [{ ...TASK_AT, done: true }]);
    expect(r).toEqual([expect.objectContaining({
      type: "DONE", reason: "Card perdido: Sem orçamento (não avançou)", occurredAt: new Date("2026-11-19T15:00:00.000Z"),
      pipedriveRef: "deal:94331:perdido-realizada:2026-11-19T15:00:00.000Z",
    })]);
    expect(ev({ pipedriveStageId: 108, status: "CANCELED" }, lost, [{ ...TASK_AT, done: true }]).map((e) => e.type)).toEqual(["DONE"]);
    expect(ev({ pipedriveStageId: 108, status: "DONE" }, lost, [{ ...TASK_AT, done: true }])).toEqual([]);
  });
  it("in doubt, no change: task done without Resultado and card still at the AT stage", () => {
    expect(ev({ pipedriveStageId: 108 }, {}, [{ ...TASK_AT, done: true }])).toEqual([]);
    expect(ev({ pipedriveStageId: 108 }, {}, [])).toEqual([]);
  });
  it("card back before the AT reopens it, same time", () => {
    const back = { stage_id: 108, stage_change_time: "2026-11-19T12:00:00Z" };
    const done = { ...TASK_AT, done: true };
    expect(ev({ status: "DONE", pipedriveStageId: 31 }, back, [done])).toEqual([
      expect.objectContaining({ type: "PIPEDRIVE_STAGE", pipedriveStageId: 108 }),
      { type: "REOPENED", occurredAt: new Date("2026-11-19T12:00:00.000Z"), previousScheduledFor: null, newScheduledFor: null, reason: "Card voltou para AT Diag. Agendada no Pipedrive", pipedriveStageId: null, pipedriveRef: "deal:94331:reaberta:108:2026-11-19T12:00:00.000Z" },
    ]);
    expect(ev({ status: "CANCELED", pipedriveStageId: 108 }, { status: "open" }, [done]).map((e) => e.type)).toEqual(["REOPENED"]);
    expect(ev({ status: "SCHEDULED", pipedriveStageId: 108 }, back, [done])).toEqual([]);
  });
  it("the task's Resultado holds the outcome even when the card goes back", () => {
    expect(ev({ status: "NO_SHOW", pipedriveStageId: 31 }, { stage_id: 108 }, [{ ...TASK_AT, done: true, outcome: 665 }]).map((e) => e.type)).toEqual(["PIPEDRIVE_STAGE"]);
  });
  it("forward, back and forward again logs each time with a new key", () => {
    const done = { ...TASK_AT, done: true };
    const first = ev({ pipedriveStageId: 108 }, { stage_id: 31, stage_change_time: "2026-11-18T21:00:00Z" }, [done]);
    const second = ev({ status: "SCHEDULED", pipedriveStageId: 108 }, { stage_id: 31, stage_change_time: "2026-11-20T09:00:00Z" }, [done]);
    const ref = (l: typeof first) => l.find((e) => e.type === "DONE")!.pipedriveRef;
    expect(ref(first)).not.toBe(ref(second));
  });
});
