// Casos portados de src/lib/personas.test.ts do app antigo, rodando contra as regras do seed do NTec.
import { describe, it, expect } from "vitest";
import { compileRules, matchPersona as match, suggestPersona as suggest } from "@/lib/outbound/persona";
import { personas } from "../../../prisma/seed/ntec";

const compiled = compileRules(
  personas.flatMap((p) => p.rules.map((pattern, i) => ({ personaCode: p.code, pattern, priority: p.priority + i }))),
  personas.find((p) => p.isDefault)!.code
);
const suggestPersona = (cargo: string, headline = "") => suggest(cargo, headline, compiled);
const matchPersona = (t: string) => match(t, compiled);

describe("suggestPersona (regras do seed NTec)", () => {
  it.each([
    ["Diretor de TI", "owner_tecnologia"], ["Coordenador de Logística", "owner_operacao"],
    ["", "owner_operacao"], ["Consultor", "owner_operacao"],
    ["CIO", "owner_tecnologia"], ["Chief Technology Officer - CTO", "owner_tecnologia"],
    ["Analista de Sistemas", "owner_tecnologia"], ["Especialista em Tecnologia", "owner_tecnologia"],
    ["Tech Lead", "owner_tecnologia"], ["ARQUITETA de Soluções", "owner_tecnologia"],
    ["Gerente de Desenvolvimento", "owner_tecnologia"],
    ["CEO", "patrocinador_executivo"], ["CFO", "patrocinador_executivo"], ["Presidente", "patrocinador_executivo"],
    ["Vice-Presidente Comercial", "patrocinador_executivo"], ["VP de Vendas", "patrocinador_executivo"],
    ["Diretora Financeira", "patrocinador_executivo"], ["Sócia", "patrocinador_executivo"],
    ["Sócios Fundadores", "patrocinador_executivo"], ["Cofundador", "patrocinador_executivo"],
    ["Fundadora", "patrocinador_executivo"], ["Owner", "patrocinador_executivo"],
    ["Gerente de Compras", "owner_operacao"], ["Head de Vendas", "owner_operacao"],
    ["Gestora Comercial", "owner_operacao"], ["Encarregado de Turno", "owner_operacao"],
    ["Coordenadora de Produção", "owner_operacao"], ["Coordenador de Manutenção", "owner_operacao"],
    ["Coordenador de Engenharia", "owner_operacao"],
    ["Analista Financeiro", "owner_processo"], ["Assistente Administrativo", "owner_processo"],
    ["Especialista em Compras", "owner_processo"], ["Supervisor de Produção", "owner_processo"],
    ["Líder de Time", "owner_processo"], ["Coordenador de Marketing", "owner_processo"],
  ])("%s → %s", (cargo, esperado) => {
    expect(suggestPersona(cargo)).toBe(esperado);
  });

  it("segue a prioridade tecnologia → patrocinador → operação → processo", () => {
    expect(suggestPersona("CTO & Co-founder")).toBe("owner_tecnologia");
    expect(suggestPersona("Gerente de Sistemas")).toBe("owner_tecnologia");
    expect(suggestPersona("Head de Tecnologia")).toBe("owner_tecnologia");
    expect(suggestPersona("Coordenador de TI")).toBe("owner_tecnologia");
    expect(suggestPersona("Diretor de Operações")).toBe("patrocinador_executivo");
    expect(suggestPersona("COO")).toBe("patrocinador_executivo");
    expect(suggestPersona("Gerente de Projetos")).toBe("owner_operacao");
  });

  it("casa palavra inteira", () => {
    expect(matchPersona("Estatística")).toBeNull();
    expect(matchPersona("Logística")).toBeNull();
    expect(matchPersona("Gestão de TIme")).toBeNull();
    expect(matchPersona("VPN")).toBeNull();
    expect(matchPersona("Diretoria")).toBeNull();
    expect(matchPersona("Ceo")).toBe("patrocinador_executivo");
    expect(matchPersona("Gestor de TI, Financeiro")).toBe("owner_tecnologia");
  });

  it("trata os casos ambíguos", () => {
    expect(suggestPersona("Desenvolvimento de Negócios")).toBe("owner_operacao");
    expect(suggestPersona("Gerente de Desenvolvimento Comercial")).toBe("owner_operacao");
    expect(suggestPersona("Business Development")).toBe("owner_operacao");
    expect(matchPersona("Product Owner")).toBeNull();
    expect(matchPersona("Process Owner")).toBeNull();
    expect(suggestPersona("Product Owner")).toBe("owner_operacao");
    expect(suggestPersona("Engenheiro de Software")).toBe("owner_operacao");
  });

  it("trata acento solto (texto decomposto) como o acento junto", () => {
    expect(suggestPersona("Líder de Time")).toBe("owner_processo");
    expect(suggestPersona("Dirétor de TI")).toBe("owner_tecnologia");
  });

  it("usa o headline quando o cargo não diz nada", () => {
    expect(suggestPersona("", "Diretor de TI | Transformação digital")).toBe("owner_tecnologia");
    expect(suggestPersona("Consultor", "Sócio na Alfa")).toBe("patrocinador_executivo");
    expect(suggestPersona("Analista", "Diretor de TI")).toBe("owner_processo");
  });
});
