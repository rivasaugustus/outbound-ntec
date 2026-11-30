import { describe, it, expect } from "vitest";
import { missingVariables, renderSegments, renderText, sampleValues } from "@/lib/outbound/render-template";

describe("render-template", () => {
  const values = { "[FIRST NAME]": "Marina", "[NOME]": "Ana", "[CARGO]": "" };

  it("splits text and variables", () => {
    expect(renderSegments("Olá, [FIRST NAME]! Sou [NOME].", values)).toEqual([
      { text: "Olá, " }, { variable: "[FIRST NAME]", value: "Marina" }, { text: "! Sou " }, { variable: "[NOME]", value: "Ana" }, { text: "." },
    ]);
  });

  it("keeps missing (or empty) variables visible and lists them once", () => {
    expect(renderText("Como [CARGO] da [EMPRESA], [EMPRESA]", values)).toBe("Como [CARGO] da [EMPRESA], [EMPRESA]");
    expect(missingVariables("Como [CARGO] da [EMPRESA], [EMPRESA]", values)).toEqual(["[CARGO]", "[EMPRESA]"]);
  });

  it("sample values follow the hunter's gender", () => {
    expect(sampleValues("Ana Ribeiro", "FEMININO")["[CONSULTOR]"]).toBe("consultora");
    expect(sampleValues("Bruno Lima", "MASCULINO")["[NOME]"]).toBe("Bruno");
  });
});
