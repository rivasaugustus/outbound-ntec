import { describe, it, expect } from "vitest";
import { cleanCompanyName, companyNameKey } from "@/lib/outbound/company-name";

describe("companyNameKey", () => {
  it.each([
    ["Hospital Santa Aurora Ltda.", "hospital santa aurora"],
    ["HOSPITAL  SANTA AURORA", "hospital santa aurora"],
    ["Rede Bom Preço S.A.", "rede bom preco"],
    ["Rede Bom Preço S/A", "rede bom preco"],
    ["TransVale Logística - ME", "transvale logistica"],
    ["Acme Indústria & Cia Ltda", "acme industria"],
    ["Café São João EIRELI", "cafe sao joao"],
  ])("%s → %s", (input, key) => {
    expect(companyNameKey(input)).toBe(key);
  });

  it("keeps words that only look like suffixes in the middle", () => {
    expect(companyNameKey("SA Engenharia")).toBe("sa engenharia");
    expect(companyNameKey("Me Ajuda Delivery")).toBe("me ajuda delivery");
  });

  it("cleanCompanyName trims and collapses spaces", () => {
    expect(cleanCompanyName("  Rede   Bom Preço ")).toBe("Rede Bom Preço");
  });
});

import { matchCompany, parseCompanyLines, similarCompany } from "@/lib/outbound/company-name";

describe("parseCompanyLines (old app cases)", () => {
  it("reads lines and ;, skips blanks and repeats by normalized name", () => {
    expect(parseCompanyLines("Ambev\n\n  Natura ;AMBEV\nItaú  Unibanco\nNatura Ltda")).toEqual(["Ambev", "Natura", "Itaú Unibanco"]);
  });
});

describe("similarCompany (prototype rule)", () => {
  const known = [{ nameKey: "rede bom preco" }, { nameKey: "hospital santa aurora" }, { nameKey: "padaria real" }];
  it("two shared significant words, or one-word name contained", () => {
    expect(similarCompany("supermercado bom preco express", known)).toBeNull(); // "bom" is short; only "preco" matches
    expect(similarCompany("rede preco facil", known)?.nameKey).toBe("rede bom preco");
    expect(similarCompany("hospital santa aurora sul", known)?.nameKey).toBe("hospital santa aurora");
    expect(similarCompany("aurora", known)?.nameKey).toBe("hospital santa aurora");
  });
  it("exact match is not 'similar'", () => {
    expect(similarCompany("padaria real", known)).toBeNull();
  });
});

describe("matchCompany (old app cases)", () => {
  const cos = [{ id: "1", nameKey: "itau" }, { id: "2", nameKey: "itau unibanco" }, { id: "3", nameKey: "vale" }];
  it("whole words, prefers the most specific", () => {
    expect(matchCompany("Gerente de TI no Itaú Unibanco", cos)?.id).toBe("2");
    expect(matchCompany("Analista | ITAU", cos)?.id).toBe("1");
    expect(matchCompany("Diretor na Vale S.A.", cos)?.id).toBe("3");
  });
  it("no partial words, no empty text", () => {
    expect(matchCompany("Especialista em Valuation", cos)).toBeNull();
    expect(matchCompany("", cos)).toBeNull();
  });
});
