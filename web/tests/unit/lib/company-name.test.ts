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
