import { describe, it, expect } from "vitest";
import {
  EMPTY_FILTERS, contactPatch, contactsQuery, discardMessage, firstStepMessage, formOf, replyTrack, selectAllLabel, selectionLabel, startCadenceMessage, timelineEvents, trackSteps, type StepDef,
} from "@/frontend/(user-protected)/contatos/_utils/contacts";

const steps: StepDef[] = [
  { step: 1, label: "LinkedIn 1", channel: "LINKEDIN", active: true },
  { step: 2, label: "WhatsApp 1", channel: "WHATSAPP", active: true },
  { step: 3, label: "LinkedIn 2", channel: "LINKEDIN", active: true },
  { step: 4, label: "Ligação", channel: "CALL", active: false },
];
const touch = (step: number, o: object = {}) => ({ step, round: 1, skipped: false, isLate: false, sentOn: null, ...o });

describe("contatos query", () => {
  it("leaves empty filters out and adds paging", () => {
    expect(contactsQuery(EMPTY_FILTERS)).toBe("");
    expect(contactsQuery({ ...EMPTY_FILTERS, q: "  ana ", status: "IN_CADENCE", resumption: true }, 2, 50)).toBe("q=ana&status=IN_CADENCE&resumption=true&page=2&pageSize=50");
  });
});

describe("cadence track", () => {
  it("sent, then the engine's due steps, then pending; inactive steps hidden", () => {
    const t = trackSteps(steps, [touch(1, { sentOn: "2026-11-19T00:00:00.000Z" })], 1, false, [{ step: 2, late: false }]);
    expect(t.map((s) => s.state)).toEqual(["sent", "next", "pending"]);
  });
  it("one due step per track (B10b)", () => {
    const t = trackSteps(steps, [touch(1, { sentOn: "x" })], 1, false, [{ step: 3, late: true }, { step: 2, late: false }]);
    expect(t.map((s) => s.state)).toEqual(["sent", "next", "late"]);
  });
  it("sem WhatsApp skips WhatsApp steps; only the current round counts", () => {
    const t = trackSteps(steps, [touch(1, { round: 2, sentOn: "x" })], 1, true, [{ step: 1, late: false }]);
    expect(t.map((s) => s.state)).toEqual(["next", "skip", "pending"]);
  });
  it("no due steps outside cadence (waiting, conversation)", () => {
    expect(trackSteps(steps, [], 1, false).map((s) => s.state)).toEqual(["pending", "pending", "pending"]);
  });
});

describe("reply from the drawer (B4c)", () => {
  it("'em qual toque' = touches sent in the current round, by step, with the step label", () => {
    const t = (step: number, round: number, o: object = {}) => ({ step, round, channel: "LINKEDIN" as const, plannedOn: "2026-11-19T00:00:00.000Z", sentOn: "2026-11-19T00:00:00.000Z", isLate: false, skipped: false, template: null, ...o });
    const track = replyTrack({ currentRound: 2, history: { closeReason: null, cycle: { code: "26.2" }, responses: [], resumptions: [], followUps: [],
      touches: [t(1, 1), t(3, 2, { sentOn: "2026-12-02T00:00:00.000Z", isLate: true }), t(1, 2), t(2, 2, { sentOn: null }), t(5, 2, { skipped: true })] } }, steps);
    expect(track).toEqual([
      { step: 1, label: "LinkedIn 1", state: "sent", late: false, sentOn: "2026-11-19" },
      { step: 3, label: "LinkedIn 2", state: "sent", late: true, sentOn: "2026-12-02" },
    ]);
  });
});

describe("timeline", () => {
  it("builds events oldest first; timestamps in São Paulo time", () => {
    const ev = timelineEvents({
      connectedOn: "2026-11-18T00:00:00.000Z", week: { id: "w", number: 7 },
      history: {
        closeReason: null,
        cycle: { code: "26.2" },
        touches: [
          { step: 1, round: 1, channel: "LINKEDIN", plannedOn: "2026-11-19T00:00:00.000Z", sentOn: "2026-11-19T00:00:00.000Z", isLate: false, skipped: false, template: { code: "IN01", version: 3 } },
          { step: 2, round: 1, channel: "WHATSAPP", plannedOn: "2026-11-21T00:00:00.000Z", sentOn: "2026-11-24T00:00:00.000Z", isLate: true, skipped: false, template: null },
        ],
        responses: [{ kind: "POSITIVE", respondedOn: "2026-11-25T00:00:00.000Z", originStep: 2, round: 1 }],
        resumptions: [],
        // 01:00 UTC on the 27th = 22:00 on the 26th in São Paulo
        followUps: [{ id: "f", title: "Mandar horários", dueOn: "2026-11-26T00:00:00.000Z", doneAt: "2026-11-27T01:00:00.000Z" }],
      },
    }, steps, "America/Sao_Paulo");
    expect(ev.map((e) => [e.kind, e.ymd])).toEqual([
      ["connect", "2026-11-18"], ["sent", "2026-11-19"], ["sent", "2026-11-24"], ["positive", "2026-11-25"], ["followup-done", "2026-11-26"],
    ]);
    expect(ev[0].note).toBe("importada em S07");
    expect(ev[1].note).toBe("modelo IN01 v3 · no dia");
    expect(ev[2].note).toBe("cumprido atrasado (previsto 21/11)");
    expect(ev[3].note).toBe("no WhatsApp 1");
  });
});

describe("contact patch", () => {
  const d = { contact: { name: "Ana", jobTitle: "", phone: null, company: null, persona: { id: "p1", label: "Op" }, personaConfirmed: true, noWhatsapp: false } } as never;
  it("null when nothing changed", () => {
    expect(contactPatch(d, formOf(d))).toBeNull();
  });
  it("only changed fields; empty phone/company become null", () => {
    expect(contactPatch(d, { ...formOf(d), jobTitle: " CEO ", companyId: "c1", phone: "  " })).toEqual({ jobTitle: "CEO", companyId: "c1" });
    const withPhone = { contact: { ...(d as { contact: object }).contact, phone: "11 9" } } as never;
    expect(contactPatch(withPhone, { ...formOf(withPhone), phone: "" })).toEqual({ phone: null });
  });
  it("a suggested persona is always sent, so saving confirms it", () => {
    const s = { contact: { ...(d as { contact: object }).contact, personaConfirmed: false } } as never;
    expect(contactPatch(s, formOf(s))).toEqual({ personaId: "p1" });
  });
});

describe("bulk labels", () => {
  it("selection, with the cap", () => {
    expect(selectionLabel(1, false, 300, 1000)).toBe("1 selecionado");
    expect(selectionLabel(3, true, 300, 1000)).toBe("300 selecionados · todos do filtro");
    expect(selectionLabel(3, true, 1500, 1000)).toBe("1000 selecionados (limite; o filtro tem 1500)");
  });
  it("discard toast mentions skipped", () => {
    expect(discardMessage(2, 0)).toBe("2 contatos descartados. Eles saem da fila.");
    expect(discardMessage(1, 1)).toBe("1 contato descartado. Eles saem da fila. 1 ignorado (em conversa, AT ou já fechados).");
  });
});

describe("select-all link", () => {
  it("is honest about the cap", () => {
    expect(selectAllLabel(312, 1000)).toBe("Selecionar todos os 312 do filtro");
    expect(selectAllLabel(1500, 1000)).toBe("Selecionar os primeiros 1000 de 1500 do filtro");
  });
});

describe("first-step toast", () => {
  it("counts marked and skipped", () => {
    expect(firstStepMessage(3, 0, "LinkedIn 1")).toBe("LinkedIn 1 marcado em 3 contatos.");
    expect(firstStepMessage(1, 2, "LinkedIn 1")).toBe("LinkedIn 1 marcado em 1 contato. 2 ignorados (já passaram de LinkedIn 1 ou não estão em cadência).");
    expect(firstStepMessage(0, 2, "LinkedIn 1")).toBe("Nenhum contato estava em LinkedIn 1.");
  });
});

describe("cadence track: call step", () => {
  const callSteps: StepDef[] = [
    { step: 1, label: "LinkedIn 1", channel: "LINKEDIN", active: true },
    { step: 2, label: "Ligação 1", channel: "CALL", active: true },
  ];
  it("no phone or sem WhatsApp: the call shows as skipped", () => {
    expect(trackSteps(callSteps, [], 1, false, [], true).map((s) => s.state)).toEqual(["pending", "skip"]);
    expect(trackSteps(callSteps, [], 1, true, [], false).map((s) => s.state)).toEqual(["pending", "skip"]);
    expect(trackSteps(callSteps, [], 1, false, [], false).map((s) => s.state)).toEqual(["pending", "pending"]);
  });
});

describe("startCadenceMessage", () => {
  it("says how many started and why the others stayed out", () => {
    expect(startCadenceMessage({ started: 2, noCompany: 0, blocked: 0, skipped: 0 })).toBe("Cadência iniciada hoje em 2 contatos.");
    expect(startCadenceMessage({ started: 1, noCompany: 1, blocked: 1, skipped: 3 })).toBe(
      'Cadência iniciada hoje em 1 contato. Ficaram de fora: 1 sem empresa sua (defina a empresa no contato); 1 com empresa bloqueada; 3 fora de "Aguardando início".');
    expect(startCadenceMessage({ started: 0, noCompany: 0, blocked: 0, skipped: 1 })).toBe('Nenhuma cadência iniciada. Ficaram de fora: 1 fora de "Aguardando início".');
  });
});
