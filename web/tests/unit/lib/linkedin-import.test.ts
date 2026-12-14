import { describe, it, expect } from "vitest";
import { cleanName, contactKey, jobTitleFromHeadline, jobTitleWithoutCompany, normalizarNome, parseConnectionDate, parseLinkedInConnections } from "@/lib/outbound/linkedin";
import { companyFromHeadline } from "@/lib/outbound/company-from-headline";

// Ported from the old app (siteProspec-o: cadencia.test.ts "parser do LinkedIn", "normalizarNome / cleanName", "cargo"; enriquecimento.test.ts "empresa pelo headline").
describe("parser do LinkedIn", () => {
  const now = new Date("2026-10-13T15:00:00Z"); // 13/10/2026 12h SP

  it("lê vários contatos com Ctrl+A e botão 'Enviar mensagem'", () => {
    const text = `Pular para o conteúdo principal
Início
Minha rede
1.234 conexões
Classificar por: Adicionados recentementeAdicionados recentemente
Pesquisar com filtros
Foto do perfil de Ana Souza
Ana Souza
Analista de Vendas na ACME
Conexão feita em 12 de outubro de 2026
Enviar mensagem
Mais
Foto do perfil de Bruno Lima, MBA
Bruno Lima, MBA
--
Conexão feita há 2 dias
Enviar mensagem
Foto do perfil de Carla Dias
Carla Dias
CEO | Startup
Conexão feita em 28 de set. de 2026
Mensagem`;
    const r = parseLinkedInConnections(text, now);
    expect(r.map((c) => c.name)).toEqual(["Ana Souza", "Bruno Lima", "Carla Dias"]);
    expect(r[0]!.headline).toBe("Analista de Vendas na ACME");
    expect(r[1]!.headline).toBe("");
    expect(r.map((c) => c.connectedAt)).toEqual(["2026-10-12", "2026-10-11", "2026-09-28"]);
  });

  it("funciona sem linhas de foto", () => {
    const text = `Ana Souza\nAnalista\nConexão feita em 12 de outubro de 2026\nEnviar mensagem\nBruno Lima\nDev\nConexão feita há 1 semana\nEnviar mensagem`;
    const r = parseLinkedInConnections(text, now);
    expect(r).toEqual([
      { name: "Ana Souza", headline: "Analista", connectedAt: "2026-10-12" },
      { name: "Bruno Lima", headline: "Dev", connectedAt: "2026-10-06" },
    ]);
  });

  it("formato antigo com 'Mensagem' continua funcionando", () => {
    const text = `Foto do perfil de Kenny Tan Mei\nKenny Tan Mei\nGraduando\nConexão feita em 28 de setembro de 2026\nMensagem\nFoto do perfil de Zé\nZé\nDev\nConexão feita em 1 de outubro de 2026\nMensagem`;
    expect(parseLinkedInConnections(text, now).length).toBe(2);
  });

  // LinkedIn changed the line around 2026-12-03 (every import since then came without a date).
  it("formato 'Conexão desde' (dez/2026): lê a data e não a usa como headline", () => {
    const text = `Foto do perfil de Ana Souza
Ana Souza
Analista de Vendas na ACME
Conexão desde 3 de dezembro de 2026
Enviar mensagem
Foto do perfil de Vitoria Perico Oliveira
Vitoria Perico Oliveira
Conexão desde 23 de novembro de 2026
Enviar mensagem`;
    expect(parseLinkedInConnections(text, now)).toEqual([
      { name: "Ana Souza", headline: "Analista de Vendas na ACME", connectedAt: "2026-12-03" },
      { name: "Vitoria Perico Oliveira", headline: "", connectedAt: "2026-11-23" },
    ]);
    expect(parseConnectionDate("Conexao desde 28 de set. de 2026", now)).toBe("2026-09-28");
    expect(parseConnectionDate("Connected since October 5, 2026", now)).toBe("2026-10-05");
  });

  it("datas relativas e em inglês", () => {
    expect(parseConnectionDate("Conexão feita há 3 horas", now)).toBe("2026-10-13");
    expect(parseConnectionDate("Conexão feita ontem", now)).toBe("2026-10-12");
    expect(parseConnectionDate("Conexão feita há uma semana", now)).toBe("2026-10-06");
    expect(parseConnectionDate("Conexão feita há 1 mês", now)).toBe("2026-09-13");
    expect(parseConnectionDate("Connected on October 5, 2026", now)).toBe("2026-10-05");
    expect(parseConnectionDate("Connected 2 days ago", now)).toBe("2026-10-11");
  });
});
describe("normalizarNome / cleanName", () => {
  it.each([
    ["RENATO F. RODRIGUES", "Renato F. Rodrigues"],
    ["ANA SILVA", "Ana Silva"],
    ["João Mesquita - MBA", "João Mesquita"],
    ["Leandro Rodrigues - PCD", "Leandro Rodrigues"],
    ["Fulano (PMP PMO Consultant)", "Fulano"],
    ["ÂNGELA D'ÁVILA", "Ângela D'Ávila"],
    ["Fiorato's Profile Picture", "Fiorato's Profile Picture"],
    ["LUDWIG VAN BEETHOVEN", "Ludwig van Beethoven"],
    ["Ana-Maria Souza", "Ana-Maria Souza"],
    ["MARIA DA SILVA", "Maria da Silva"],
    ["John McDonald", "John McDonald"],
    ["DE PAULA SANTOS", "De Paula Santos"],
  ])("%s", (a, b) => expect(cleanName(a)).toBe(b));
  it("preserva sigla quando há minúsculas", () =>
    expect(normalizarNome("João Mesquita MBA")).toBe("João Mesquita MBA"));
  it("primeira letra após pontuação", () => expect(normalizarNome("(PMP")).toBe("(Pmp"));
  it("apóstrofo longo fica minúsculo", () => expect(normalizarNome("FIORATO'S")).toBe("Fiorato's"));
  it("parser extrai nome da foto", () => {
    const r = parseLinkedInConnections(
      "Foto de perfil de Maria Souza\nMaria Souza\nGerente\nConexão feita em 1 de outubro de 2026",
    );
    expect(r.map((c) => c.name)).toEqual(["Maria Souza"]);
    const r2 = parseLinkedInConnections(
      "Carlos Fiorato’s profile picture\nCarlos Fiorato\nCEO\nConexão feita em 1 de outubro de 2026",
    );
    expect(r2.map((c) => c.name)).toEqual(["Carlos Fiorato"]);
  });
  it("acessar perfil e ruídos", () => {
    const r = parseLinkedInConnections(
      "Classificar por:\nPor:\nAcessar perfil de Nelson A.A última atividade de Nelson foi há 2 dias\nNelson A.\nDiretor\nSalvar no Sales Navigator\nConexão feita em 1 de outubro de 2026",
    );
    expect(r.map((c) => c.name)).toEqual(["Nelson A."]);
  });
});
describe("cargo", () => {
  it.each([
    ["Gerente Comercial na ADA", "Gerente Comercial"],
    ["Diretor Financeiro | ESG | Report GRI", "Diretor Financeiro"],
    ["CEO @ Vellore", "CEO"],
    ["Sales Manager at Bild", "Sales Manager"],
    ["Co-founder - Startup X", "Co-founder"],
    ["Analista Técnico na Ada", "Analista Técnico"],
    ["| Só barra", "| Só barra"],
  ])("%s", (a, b) => expect(jobTitleFromHeadline(a)).toBe(b));
  it("remove empresa do fim do cargo", () => {
    expect(jobTitleWithoutCompany("Gerente Comercial na ADA", "Ada")).toBe("Gerente Comercial");
    expect(jobTitleWithoutCompany("Diretora no Grupo Bild", "grupo bíld")).toBe("Diretora");
    expect(jobTitleWithoutCompany("Gerente Comercial na ADA", "Outra")).toBe("Gerente Comercial na ADA");
  });
});

describe("empresa pelo headline", () => {
  it.each([
    ["Gerente Comercial na Ambev", "Ambev", "FEMININO"],
    ["Head de Produto no iFood | Ex-Nubank", "iFood", "MASCULINO"],
    ["CEO @ Vellore", "Vellore", "FEMININO"],
    ["CTO @Nuvemshop", "Nuvemshop", "FEMININO"],
    ["Sales Manager at Bild", "Bild", "FEMININO"],
    ["Gerente de Vendas do Grupo Boticário", "Grupo Boticário", "MASCULINO"],
    ["Diretora da Área de RH da Natura", "Natura", "FEMININO"],
    ["Gerente na Ambev em São Paulo", "Ambev", "FEMININO"],
    ["Analista de Dados na XP Inc. | Python | SQL", "XP Inc", "FEMININO"],
    [
      "Coordenadora de TI no Hospital Sírio-Libanês, São Paulo",
      "Hospital Sírio-Libanês",
      "MASCULINO",
    ],
    ["Ex-Google | Engenheira de Software no Itaú Unibanco", "Itaú Unibanco", "MASCULINO"],
    ["Johnson & Johnson | Gerente na Johnson & Johnson", "Johnson & Johnson", "FEMININO"],
    ["Analista na 99", "99", "FEMININO"],
  ])("%s", (headline, name, gender) => {
    expect(companyFromHeadline(headline)).toEqual({ name, gender });
  });

  it.each([
    "CEO",
    "Diretor Financeiro | ESG | Report GRI",
    "Especialista em Vendas B2B",
    "Ajudo empresas a crescer no digital",
    "Analista na área de dados",
    "Estudante de Engenharia na USP",
    "Aberto a oportunidades na área comercial",
    "Ex-gerente na Ambev",
    "Consultor no mercado financeiro",
    "Gerente na empresa de logística da família há mais de vinte anos de mercado",
    "contato: joao@empresa.com",
    "",
  ])("sem empresa clara: %s", (headline) => {
    expect(companyFromHeadline(headline)).toBeNull();
  });
});

describe("contactKey", () => {
  it("ignores accents, case and spaces", () => {
    expect(contactKey(" Ângela  Dávila", "CEO na ACME")).toBe(contactKey("angela davila", "ceo na acme"));
  });
});
