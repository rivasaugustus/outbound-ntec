import { describe, expect, it } from "vitest";
import { canalDaSkill, conferir, dataHoraDaSkill, lerPedido, paraSkill, refRemarcacao, tasksInformadas, type AtParaConferir } from "@/lib/outbound/ats-skill";

// Golden tests ported from the old app (siteProspec-o src/lib/atsSkill.test.ts): the skill's contract.
// Request as the skill builds it for the real Perplan Ficha (card 94413).
const MARCAR = {
  acao: "marcar", card: 94413, hunter: "@Mariana.Altali", cn: "leonardo.blanco", canal: "Whatsapp", mensagem: "respondeu ao WhatsApp 1",
  empresa: "Perplan Incorporações", prospect: "Lucas Verdolini", cargo: "Gerente de vendas", setor: "Real State",
  linkedin: "https://www.linkedin.com/in/lucas-verdolini-a30b84231/", motivo: "Grande empresa de incorporação imobiliária.",
  ficha: "Ficha de AT - Perplan Incorporações\n...", agendada: "2026-11-20 15:00", pessoa: "67977", organizacao: 235,
  tasks: { at: 160626, tp1: 160624, tp3: null, tp4: 160625 },
};
const AT: AtParaConferir = {
  card: 94413, empresa: "Perplan Incorporações", prospect: "Lucas Verdolini", hunter: "mariana.altali", cn: "leonardo.blanco", canal: "WhatsApp",
  status: "SCHEDULED", agendadaAtual: new Date("2026-11-20T18:00:00+00:00"), tasks: { at: 160626, tp1: 160624, tp3: null, tp4: 160625 },
};

describe("skill values", () => {
  it("date and time in Brasília, in the skill's format or ISO", () => {
    expect(dataHoraDaSkill("2026-11-20 15:00")).toBe("2026-11-20T15:00:00-03:00");
    expect(dataHoraDaSkill("2026-11-20T15:00")).toBe("2026-11-20T15:00:00-03:00");
    expect(dataHoraDaSkill("2026-11-20T18:00:00Z")).toBe("2026-11-20T18:00:00Z");
    expect(dataHoraDaSkill("20/11 15h")).toBeNull();
    expect(dataHoraDaSkill("2026-11-20 25:00")).toBeNull();
    expect(dataHoraDaSkill(null)).toBeNull();
    expect(paraSkill(new Date("2026-11-20T18:00:00Z"))).toBe("2026-11-20 15:00");
  });
  it("channel in the platform's spelling", () => {
    expect(canalDaSkill("whatsapp")).toBe("WhatsApp");
    expect(canalDaSkill("Email")).toBe("E-mail");
    expect(canalDaSkill("cold_call")).toBe("Cold Call");
    expect(canalDaSkill("Ligação")).toBe("Cold Call");
    expect(canalDaSkill("LinkedIn")).toBe("LinkedIn");
    expect(canalDaSkill("pombo")).toBeNull();
  });
});

describe("lerPedido", () => {
  it("marcar: normalizes login, channel, date and ids", () => {
    expect(lerPedido(MARCAR)).toEqual({
      pedido: { ...MARCAR, hunter: "mariana.altali", canal: "WhatsApp", agendada: "2026-11-20T15:00:00-03:00", pessoa: 67977, tasks: { at: 160626, tp1: 160624, tp3: null, tp4: 160625 } },
    });
  });
  it("marcar: says what is missing and refuses an unknown channel", () => {
    expect(lerPedido({ acao: "marcar", empresa: "X" })).toEqual({ erro: "Campos obrigatórios: card, prospect, agendada (AAAA-MM-DD HH:MM, Brasília)." });
    expect(lerPedido({ ...MARCAR, canal: "pombo" })).toEqual({ erro: "Canal desconhecido: pombo." });
  });
  it("remarcar and conferir", () => {
    expect(lerPedido({ acao: "remarcar", card: "94413", nova: "2026-11-27 10:00", motivo: " viagem " })).toEqual({
      pedido: { acao: "remarcar", card: 94413, nova: "2026-11-27T10:00:00-03:00", motivo: "viagem", ficha: null, tasks: { at: null, tp1: null, tp3: null, tp4: null } },
    });
    expect(lerPedido({ acao: "remarcar", card: 1 })).toEqual({ erro: "Campos obrigatórios: nova (AAAA-MM-DD HH:MM, Brasília)." });
    expect(lerPedido({ acao: "conferir", empresa: "Perplan" })).toEqual({ erro: "Informe card ou prospect." });
    expect(lerPedido({ acao: "apagar" })).toEqual({ erro: 'acao deve ser "conferir", "marcar" ou "remarcar".' });
    expect(lerPedido(null)).toEqual({ erro: "Corpo JSON obrigatório." });
  });
});

describe("conferir", () => {
  it("finds by prospect without accents and says whether it is the same company", () => {
    const outra = { ...AT, card: 1, empresa: "Outra SA" };
    const r = conferir([AT, outra], { acao: "conferir", empresa: "Perplan", prospect: "lucas  VERDOLINI", card: null });
    expect(r.map((x) => [x.card, x.mesma_empresa])).toEqual([[94413, true], [1, false]]);
    expect(r[0]).toMatchObject({ status: "agendada", agendada_atual: "2026-11-20 15:00", hunter: "mariana.altali", tasks: { at: 160626, tp1: 160624, tp3: null, tp4: 160625 } });
  });
  it("finds by card", () => {
    expect(conferir([AT], { acao: "conferir", empresa: "", prospect: "", card: 94413 }).map((x) => x.card)).toEqual([94413]);
    expect(conferir([AT], { acao: "conferir", empresa: "", prospect: "Fulano", card: null })).toEqual([]);
    expect(conferir([{ ...AT, status: "NO_SHOW" }], { acao: "conferir", empresa: "", prospect: "", card: 94413 })[0].status).toBe("no_show");
  });
});

describe("writing", () => {
  it("reschedule reference is stable: the same instant written differently gives the same one", () => {
    expect(refRemarcacao(94413, "2026-11-27T10:00:00-03:00")).toBe("skill:remarcada:94413:2026-11-27T13:00:00.000Z");
    expect(refRemarcacao(94413, "2026-11-27T13:00:00Z")).toBe(refRemarcacao(94413, "2026-11-27T10:00:00-03:00"));
  });
  it("only the informed tasks", () => {
    expect(tasksInformadas({ at: 9, tp1: null, tp3: 8 })).toEqual([{ kind: "at", activityId: 9 }, { kind: "tp3", activityId: 8 }]);
    expect(tasksInformadas({})).toEqual([]);
  });
});
