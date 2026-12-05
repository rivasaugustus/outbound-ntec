import { describe, it, expect } from "vitest";
import { closedMessage, createdMessage, dueLabel, followUpError, inView, repliedLabel, stageOf, viewCounts } from "@/frontend/(user-protected)/conversas/_utils/conversations";
import type { Conversation } from "@/frontend/(user-protected)/conversas/actions/conversations";

const TODAY = "2026-12-04";
const conv = (id: string, dueOn: string | null, late = false): Conversation => ({
  approachId: id, round: 1, response: { respondedOn: "2026-12-01", originStep: 2, via: "WhatsApp 1" }, openFollowUps: dueOn ? 1 : 0,
  nextFollowUp: dueOn ? { id: `f${id}`, approachId: id, title: "Mandar horários", dueOn, doneAt: null, createdAt: "2026-12-01T12:00:00.000Z", late } : null,
  contact: { id: `c${id}`, name: "Lucas Ferreira", jobTitle: "CEO", headline: "", phone: null, company: null, persona: null, personaConfirmed: false },
});

describe("conversas labels (server's today)", () => {
  it("replied: today or N days ago, across a month", () => {
    expect(repliedLabel(TODAY, TODAY)).toBe("respondeu hoje");
    expect(repliedLabel("2026-12-03", TODAY)).toBe("respondeu há 1 dia");
    expect(repliedLabel("2026-11-28", TODAY)).toBe("respondeu há 6 dias");
  });
  it("due badge: late (red), today, tomorrow, later", () => {
    expect(dueLabel("2026-12-02", TODAY)).toEqual({ text: "atrasado 2 dias", tone: "danger" });
    expect(dueLabel("2026-12-03", TODAY)).toEqual({ text: "atrasado 1 dia", tone: "danger" });
    expect(dueLabel(TODAY, TODAY)).toEqual({ text: "hoje", tone: "primary" });
    expect(dueLabel("2026-12-05", TODAY)).toEqual({ text: "amanhã · 05/12", tone: "outline" });
    expect(dueLabel("2026-12-10", TODAY)).toEqual({ text: "10/12", tone: "outline" });
  });
  it("toasts", () => {
    expect(closedMessage("Lucas Ferreira")).toBe("Conversa com Lucas encerrada.");
    expect(createdMessage(TODAY, TODAY)).toBe("Tarefa criada para hoje.");
    expect(createdMessage("2026-12-08", TODAY)).toBe("Tarefa criada para 08/12.");
  });
});

describe("views and stages", () => {
  const items = [conv("1", TODAY), conv("2", "2026-12-01", true), conv("3", null), conv("4", "2026-12-09")];
  it("hoje = next follow-up due today; atrasados = late; todas", () => {
    expect(viewCounts(items, TODAY)).toEqual({ hoje: 1, atrasados: 1, todas: 4 });
    expect(inView(items, "hoje", TODAY).map((c) => c.approachId)).toEqual(["1"]);
    expect(inView(items, "atrasados", TODAY).map((c) => c.approachId)).toEqual(["2"]);
    expect(inView(items, "todas", TODAY)).toHaveLength(4);
  });
  it("Quadro: no open follow-up = Respondeu", () => {
    expect(items.map(stageOf)).toEqual(["followup", "followup", "respondeu", "followup"]);
  });
});

describe("follow-up dialog", () => {
  it("needs a title and a date; not before today unless editing", () => {
    expect(followUpError(" ", TODAY, TODAY)).toBe("Escreva a tarefa.");
    expect(followUpError("x".repeat(201), TODAY, TODAY)).toBe("Até 200 caracteres.");
    expect(followUpError("Ligar", "", TODAY)).toBe("Escolha a data.");
    expect(followUpError("Ligar", "2026-12-03", TODAY)).toBe("A data não pode ser antes de hoje.");
    expect(followUpError("Ligar", "2026-12-03", TODAY, true)).toBeNull();
    expect(followUpError("Ligar", TODAY, TODAY)).toBeNull();
  });
});
