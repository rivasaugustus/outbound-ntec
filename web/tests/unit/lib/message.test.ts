import { describe, it, expect } from "vitest";
import { buildMessage, greeting, jobTitleWithoutCompany, manualIn, messageValues, timeWindow, whatsappLink, withArticle } from "@/lib/outbound/message";

const TZ = "America/Sao_Paulo";
// Tuesday 09/12/2026, 10:00 in São Paulo
const TUE_10 = new Date("2026-12-09T13:00:00.000Z");
const input = (o: Partial<Parameters<typeof messageValues>[0]> = {}) => ({
  contact: { name: "Leticia Moraes", jobTitle: "Gerente de Operações no Hospital São Lucas" },
  company: { name: "Hospital São Lucas", gender: "MASCULINO" as const, pain: "a fila de atendimento sem previsibilidade" },
  hunter: { displayName: "Ana Ribeiro", messageName: null, gender: "FEMININO" as const },
  timezone: TZ, now: TUE_10, ...o,
});

describe("pieces (ported from the old app)", () => {
  it("company article by gender", () => {
    expect(withArticle("na", "Hospital X", "MASCULINO")).toBe("no Hospital X");
    expect(withArticle("a", "Clínica Y", "FEMININO")).toBe("a Clínica Y");
    expect(withArticle("da", "Acme", "SEM_ARTIGO")).toBe("de Acme");
    expect(withArticle("a", "Acme", "SEM_ARTIGO")).toBe("Acme");
  });
  it("job title doesn't repeat the company", () => {
    expect(jobTitleWithoutCompany("Gerente de Operações na Química Paulista", "Quimica paulista")).toBe("Gerente de Operações");
    expect(jobTitleWithoutCompany("CTO | Acme", "Acme")).toBe("CTO");
    expect(jobTitleWithoutCompany("Analista na área de dados", "Acme")).toBe("Analista na área de dados");
  });
  it("greeting and time window in São Paulo time", () => {
    expect(greeting(TZ, TUE_10)).toBe("Bom dia");
    expect(greeting(TZ, new Date("2026-12-09T19:00:00.000Z"))).toBe("Boa tarde");
    expect(greeting(TZ, new Date("2026-12-09T23:30:00.000Z"))).toBe("Boa noite");
    expect(timeWindow(TZ, TUE_10)).toBe("nos próximos dias");
    // Thursday 01:00 UTC = Wednesday 22:00 in São Paulo → still "dias"
    expect(timeWindow(TZ, new Date("2026-12-10T01:00:00.000Z"))).toBe("nos próximos dias");
    expect(timeWindow(TZ, new Date("2026-12-11T13:00:00.000Z"))).toBe("nas próximas semanas");
  });
});

describe("messageValues", () => {
  it("computes every non-manual variable", () => {
    expect(messageValues(input())).toEqual({
      "[FIRST NAME]": "Leticia", "[EMPRESA]": "Hospital São Lucas", "[NA_EMPRESA]": "no Hospital São Lucas", "[A_EMPRESA]": "o Hospital São Lucas",
      "[DA_EMPRESA]": "do Hospital São Lucas", "[CARGO]": "Gerente de Operações", "[DOR_DO_SETOR]": "a fila de atendimento sem previsibilidade",
      "[NOME]": "Ana", "[CONSULTOR]": "consultora", "[OBRIGADO]": "obrigada", "[SAUDACAO]": "Bom dia", "[JANELA]": "nos próximos dias",
    });
  });
  it("missing data stays null; messageName wins over the first name", () => {
    const v = messageValues(input({ company: null, contact: { name: "Thiago", jobTitle: "" }, hunter: { displayName: "Bruno Lima", messageName: "Bruno L.", gender: "MASCULINO" } }));
    expect([v["[EMPRESA]"], v["[NA_EMPRESA]"], v["[CARGO]"], v["[DOR_DO_SETOR]"]]).toEqual([null, null, null, null]);
    expect([v["[NOME]"], v["[CONSULTOR]"]]).toEqual(["Bruno L.", "consultor"]);
  });
});

describe("buildMessage", () => {
  const body = "Olá, [FIRST NAME]!\n\n[RAPPORT]\n\nVi que você atua como [CARGO] na [EMPRESA]. Podemos conversar na [DIA_SUGERIDO]?";
  const values = messageValues(input());
  it("legacy [RAPPORT]: its line goes, never missing; [DIA_SUGERIDO] is missing until filled; old 'na [EMPRESA]' agrees with the company", () => {
    const m = buildMessage(body, values);
    expect(m.text).toBe("Olá, Leticia!\n\nVi que você atua como Gerente de Operações no Hospital São Lucas. Podemos conversar na [DIA_SUGERIDO]?");
    expect(m.missing).toEqual(["[DIA_SUGERIDO]"]);
  });
  it("with [DIA_SUGERIDO], nothing is missing; a [RAPPORT] value is ignored (retired)", () => {
    const m = buildMessage(body, values, { "[RAPPORT]": "Vi a inauguração da nova ala.", "[DIA_SUGERIDO]": "terça-feira (16/12)" });
    expect(m.missing).toEqual([]);
    expect(m.text).toContain("Olá, Leticia!\n\nVi que você");
    expect(m.text).toContain("na terça-feira (16/12)?");
  });
  it("lists missing company data; inline legacy rapport just disappears", () => {
    const m = buildMessage("[RAPPORT] Oi [FIRST NAME], sobre [DOR_DO_SETOR] [NA_EMPRESA].", messageValues(input({ company: null })));
    expect(m.missing).toEqual(["[DOR_DO_SETOR]", "[NA_EMPRESA]"]);
    expect(m.text.startsWith("Oi Leticia")).toBe(true);
  });
  it("manual fields the text uses", () => {
    expect(manualIn(body)).toEqual(["[DIA_SUGERIDO]"]);
    expect(manualIn("Oi [FIRST NAME]")).toEqual([]);
  });
});

describe("whatsappLink", () => {
  it("adds 55, needs 10+ digits", () => {
    expect(whatsappLink("(11) 98765-1020", "Oi, tudo bem?")).toBe("https://wa.me/5511987651020?text=Oi%2C%20tudo%20bem%3F");
    expect(whatsappLink("+55 11 98765-1020", "x")).toBe("https://wa.me/5511987651020?text=x");
    expect(whatsappLink("9876-1020", "x")).toBeNull();
    expect(whatsappLink(null, "x")).toBeNull();
  });
});
