import { describe, expect, it } from "vitest";
import {
  agendadaDoCard, atEligibility, brasiliaFromUtc, htmlToText, marcarDoCard, mensagemDoCanal, parseFicha, remarcacaoNote, remarcacaoReason,
  skillTaskKind, skillTasks, timeFromSubject, webhookWorthIt, type AtSyncConfig, type CardData, type PdAtDeal, type PdNote,
} from "@/lib/outbound/pipedrive-at";
import type { PdActivity } from "@/lib/outbound/pipedrive";

// Fixtures follow the criar-card skill (plan 003, cases 1–10). Fictional data.
const HUNTER = "2e9e1edaa8c01d43869bc9e949a5873ba2163ca4";
const CANAL = "97d0502cc2b489986844a93b374656e5acf179e1";
const SUB = "4fd6987bdbb61585b82d4fe99ed0cf6cbb2b2218";
const SETOR = "6ea1ea74da5fbb8cb6a8dd741a96a9bc8b4e379f";
const CARGO = "54dfa4cb1118103bebc367d6e0ae574df374d478";

const cfg: AtSyncConfig = {
  pipelineId: 6, labelId: 34, hunterField: HUNTER, entryChannelField: CANAL, outboundOption: 28, companySizeField: null, personJobTitleField: CARGO,
  atStageId: 108, suborigemField: SUB, suborigemChannels: { 191: "linkedin", 39: "email", 37: "whatsapp", 610: "coldcall", 36: "instagram" },
  sectorField: SETOR, autoSince: "2026-11-01",
};

const deal = (o: Partial<PdAtDeal> = {}): PdAtDeal => ({
  id: 9001, title: "Empresa Exemplo - Fulana Souza", pipeline_id: 6, stage_id: 108, status: "open", owner_id: 77, person_id: 501, org_id: 601,
  label_ids: [34], add_time: "2026-11-23T13:00:00Z", update_time: "2026-11-23T13:00:00Z",
  custom_fields: { [HUNTER]: 1234, [CANAL]: 28, [SUB]: 191, [SETOR]: 168 }, ...o,
});

const FICHA_HTML =
  "Ficha de AT - Empresa Exemplo<br><br>Nome do prospect: Fulana Souza<br>Cargo: Diretora de Operações<br>Setor: Logística<br>" +
  "LinkedIn: linkedin.com/in/fulanasouza<br>Canal de Contato: LinkedIn, respondeu à 2ª mensagem<br>Data: qui 26/11 9h30<br><br>" +
  "Por que prospectou? Opera frota própria e controla entregas em planilha.<br>@Sophia Labadessa<br>Hunter: joao.silva<br><br>Registrada em 23/11/2026";

const note = (id: number, content: string, add = "2026-11-23T13:01:00Z"): PdNote => ({ id, content, add_time: add, active_flag: true });
const act = (id: number, subject: string, due: string, o: Partial<PdActivity> = {}): PdActivity => ({
  id, subject, type: "email", due_date: due, due_time: null, done: false, add_time: "2026-11-23T13:02:00Z", update_time: "2026-11-23T13:02:00Z", ...o,
});
const fullTasks = [
  act(11, "LinkedIn - TP1 confirmação", "2026-11-24", { type: "mensagem" }),
  act(13, "LinkedIn - TP3 pré-AT, enviar 14h", "2026-11-25", { type: "mensagem" }),
  act(14, "LinkedIn - TP4 sala 9h27", "2026-11-26", { type: "mensagem" }),
  act(15, "AT - 9h30 @joao.silva", "2026-11-26", { type: "meeting" }),
];

const card = (o: Partial<CardData> = {}): CardData => ({
  deal: deal(), person: { id: 501, name: "Fulana Souza", custom_fields: { [CARGO]: "Diretora de Operações" } }, org: { id: 601, name: "Empresa Exemplo" },
  notes: [note(1, FICHA_HTML)], acts: fullTasks,
  hunterOptions: new Map([[1234, "joao.silva"], [424, "augustus.rivas"]]), sectorOptions: new Map([[168, "Logistics"]]),
  cns: [{ id: "cn-sophia", login: "sophia.labadessa", email: "sophia.labadessa@polijunior.com.br", pipedriveUserId: 77 }],
  ...o,
});

describe("case 1: complete card from the skill (LinkedIn)", () => {
  it("builds the same marcar the skill sends", () => {
    const r = marcarDoCard(card(), cfg);
    expect(r.kind).toBe("ready");
    if (r.kind !== "ready") return;
    expect(r.issues).toEqual([]);
    expect(r.semFicha).toBe(false);
    expect(r.cnId).toBe("cn-sophia");
    expect(r.pedido).toEqual({
      acao: "marcar", card: 9001, hunter: "joao.silva", cn: "sophia.labadessa", canal: "LinkedIn", mensagem: "respondeu à 2ª mensagem",
      empresa: "Empresa Exemplo", prospect: "Fulana Souza", cargo: "Diretora de Operações", setor: "Logística", linkedin: "linkedin.com/in/fulanasouza",
      motivo: "Opera frota própria e controla entregas em planilha.", ficha: expect.stringContaining("Ficha de AT - Empresa Exemplo\n\nNome do prospect: Fulana Souza"),
      agendada: "2026-11-26T09:30:00-03:00", pessoa: 501, organizacao: 601, tasks: { at: 15, tp1: 11, tp3: 13, tp4: 14 },
    });
  });
});

describe("case 2: AT the next business day", () => {
  it("tp1 and tp3 are null", () => {
    const r = marcarDoCard(card({ acts: [act(14, "WhatsApp - TP4 sala 14h57", "2026-11-26"), act(15, "AT - 15h @joao.silva", "2026-11-26", { type: "meeting" })] }), cfg);
    expect(r.kind === "ready" && r.pedido.tasks).toEqual({ at: 15, tp1: null, tp3: null, tp4: 14 });
    expect(r.kind === "ready" && r.pedido.agendada).toBe("2026-11-26T15:00:00-03:00");
  });
});

describe("case 3: the card arrives before its tasks", () => {
  it("is pending without the AT task, ready once it exists", () => {
    expect(marcarDoCard(card({ acts: [] }), cfg)).toEqual({ kind: "pending", reason: expect.stringContaining("sem task") });
    expect(marcarDoCard(card({ acts: [fullTasks[3]] }), cfg).kind).toBe("ready");
  });
});

describe("case 5 and 6: reschedules", () => {
  const remarcacao = note(2, "Ficha de Remarcação - Empresa Exemplo<br>Prospect: Fulana Souza<br>Nova data: seg 30/11 10h<br>Motivo: conflito de agenda da prospect<br>@Sophia Labadessa<br>Remarcada em 24/11/2026: 26/11 09:30 → 30/11 10:00", "2026-11-24T15:05:00Z");
  const moved = act(15, "AT - 10h @joao.silva", "2026-11-30", { type: "reuniao_remarcada", update_time: "2026-11-24T15:04:00Z" });

  it("the moved task gives the new time", () => {
    expect(agendadaDoCard([moved])).toEqual({ agendada: "2026-11-30 10:00", from: "at_task" });
  });
  it("waits for the Ficha de Remarcação while the task change is fresh, then reads its Motivo", () => {
    const since = new Date("2026-11-23T13:00:00Z");
    expect(remarcacaoReason(moved, [note(1, FICHA_HTML)], since, new Date("2026-11-24T15:06:00Z"))).toEqual({ wait: true });
    expect(remarcacaoReason(moved, [note(1, FICHA_HTML), remarcacao], since, new Date("2026-11-24T15:06:00Z")))
      .toEqual({ wait: false, motivo: "conflito de agenda da prospect", ficha: expect.stringContaining("Ficha de Remarcação") });
    expect(remarcacaoReason(moved, [], since, new Date("2026-11-24T15:20:00Z"))).toEqual({ wait: false, motivo: null, ficha: null });
  });
  it("a reschedule by hand (task still 'meeting') doesn't wait", () => {
    expect(remarcacaoReason({ ...moved, type: "meeting" }, [], null, new Date("2026-11-24T15:05:00Z"))).toEqual({ wait: false, motivo: null, ficha: null });
  });
  it("an older Ficha de Remarcação doesn't count for a newer reschedule", () => {
    expect(remarcacaoNote([remarcacao], new Date("2026-11-25T00:00:00Z"))).toBeNull();
  });
  it("case 6: the old AT task was done and a new one created → the new id", () => {
    const acts = [act(15, "AT - 9h30 @joao.silva", "2026-11-26", { done: true, type: "meeting" }), act(21, "AT - 10h @joao.silva", "2026-11-30", { type: "reuniao_remarcada", add_time: "2026-11-24T15:04:00Z" })];
    expect(skillTasks(acts).at).toBe(21);
    expect(agendadaDoCard(acts)?.agendada).toBe("2026-11-30 10:00");
  });
});

describe("case 7: card created by hand", () => {
  it("no ficha, a meeting at 12:30 UTC → 09:30, marked sem ficha", () => {
    const r = marcarDoCard(card({ notes: [], acts: [act(30, "Reunião com a Fulana", "2026-11-26", { type: "meeting", due_time: "12:30:00" }), act(31, "Ligar amanhã", "2026-11-25", { type: "call" })] }), cfg);
    expect(r.kind).toBe("ready");
    if (r.kind !== "ready") return;
    expect(r.semFicha).toBe(true);
    expect(r.issues).toContain("sem ficha: card sem nota \"Ficha de AT -\"");
    expect(r.pedido.agendada).toBe("2026-11-26T09:30:00-03:00");
    expect(r.pedido).toMatchObject({ ficha: null, motivo: null, linkedin: null, mensagem: null, setor: "Logistics", cargo: "Diretora de Operações" });
    expect(r.pedido.tasks).toEqual({ at: null, tp1: null, tp3: null, tp4: null }); // hand-made tasks are ignored
  });
});

describe("case 8 and the inbound card: which cards count", () => {
  it("ignores pipeline 6 without label 34", () => {
    expect(atEligibility(deal({ label_ids: [12] }), cfg).ok).toBe(false);
  });
  it("ignores the NTec inbound (Canal de Entrada ≠ Outbound)", () => {
    expect(atEligibility(deal({ custom_fields: { [HUNTER]: 1234, [CANAL]: 27, [SUB]: 37 } }), cfg).ok).toBe(false);
  });
  it("ignores closed cards, other stages, cards added before autoSince, and everything when off", () => {
    expect(atEligibility(deal({ status: "won" }), cfg).ok).toBe(false);
    expect(atEligibility(deal({ stage_id: 31 }), cfg).ok).toBe(false);
    expect(atEligibility(deal({ add_time: "2026-10-30T12:00:00Z" }), cfg).ok).toBe(false);
    expect(atEligibility(deal(), { ...cfg, autoSince: null }).ok).toBe(false);
    expect(atEligibility(deal(), cfg)).toEqual({ ok: true });
  });
  it("drops other units' webhooks without calling the API", () => {
    expect(webhookWorthIt({ meta: { entity: "deal" }, data: { pipeline_id: 3, label_ids: [34] } }, cfg)).toBe(false);
    expect(webhookWorthIt({ meta: { entity: "deal" }, data: { pipeline_id: 6, label_ids: [] } }, cfg)).toBe(false);
    expect(webhookWorthIt({ meta: { entity: "deal" }, data: { pipeline_id: 6, label_ids: [34] } }, cfg)).toBe(true);
    expect(webhookWorthIt({ meta: { entity: "activity" }, data: { subject: "AT - 9h30 @x", deal_id: 1 } }, cfg)).toBe(true);
    expect(webhookWorthIt({ meta: { entity: "activity" }, data: { subject: "Ligar", deal_id: 1 } }, cfg)).toBe(false);
    expect(webhookWorthIt({ meta: { entity: "note" }, data: { deal_id: 1 } }, cfg)).toBe(false);
  });
});

describe("case 9: a ficha written loosely", () => {
  const text = htmlToText(
    "📋 Ficha de AT – Indústria Modelo<br>👤 nome do PROSPECT :  Joana Lima<br>💼 cargo: Gerente de TI<br>• SETOR: Industria<br>" +
    "🔗 Linkedin: linkedin.com/in/joana<br>📞 canal de contato: WhatsApp<br>📅 data: amanhã 15h<br>" +
    "❓ Por que prospectou?<br>Fábrica com 3 turnos;<br>controle de produção em papel.<br>https://site.exemplo.com.br<br>@Augustus Rivas",
  );
  it("reads every label and the multi-line motivo", () => {
    expect(parseFicha(text)).toMatchObject({
      empresa: "Indústria Modelo", prospect: "Joana Lima", cargo: "Gerente de TI", setor: "Industria", linkedin: "linkedin.com/in/joana",
      canalContato: "WhatsApp", data: "amanhã 15h", motivo: "Fábrica com 3 turnos;\ncontrole de produção em papel.\nhttps://site.exemplo.com.br",
    });
  });
  it("the message after the channel is empty when there is nothing", () => {
    expect(mensagemDoCanal("WhatsApp")).toBeNull();
    expect(mensagemDoCanal("E-mail - respondeu ao FUP 2")).toBe("respondeu ao FUP 2");
  });
});

describe("case 10: missing mappings never crash", () => {
  it("hunter option unknown and owner without CN → ready with the fields empty and the reasons", () => {
    const r = marcarDoCard(card({ deal: deal({ owner_id: 999, custom_fields: { [HUNTER]: 55555, [CANAL]: 28, [SUB]: 191 } }) }), cfg);
    expect(r.kind).toBe("ready");
    if (r.kind !== "ready") return;
    expect(r.pedido.hunter).toBeNull();
    expect(r.pedido.cn).toBeNull();
    expect(r.cnId).toBeNull();
    expect(r.issues).toEqual(["opção 55555 do campo Hunter não existe", "dono do card (usuário 999 do Pipedrive) sem pessoa na plataforma"]);
  });
  it("no organization → pending, never an invented company", () => {
    expect(marcarDoCard(card({ org: null, notes: [] }), cfg)).toEqual({ kind: "pending", reason: "card sem organização" });
  });
});

describe("small rules", () => {
  it("task kinds by subject prefix; hand-made tasks are ignored", () => {
    expect(skillTaskKind("E-mail - TP1 confirmação (CN em cópia)")).toBe("tp1");
    expect(skillTaskKind("WhatsApp - TP3 pré-AT, enviar 14h")).toBe("tp3");
    expect(skillTaskKind("AT - 9h30 @joao.silva")).toBe("at");
    expect(skillTaskKind("Mandar proposta")).toBeNull();
  });
  it("times from the subject and UTC → Brasília across midnight", () => {
    expect(timeFromSubject("AT - 9h30 @x")).toBe("09:30");
    expect(timeFromSubject("AT - 15h")).toBe("15:00");
    expect(timeFromSubject("AT - amanhã")).toBeNull();
    expect(brasiliaFromUtc("2026-11-27", "01:00")).toEqual({ date: "2026-11-26", time: "22:00" });
  });
  it("note text is data: tags dropped, entities decoded, nothing evaluated", () => {
    expect(htmlToText("<p>Motivo: <script>alert(1)</script>a &amp; b&nbsp;c</p>")).toBe("Motivo: alert(1)a & b c");
  });
});
