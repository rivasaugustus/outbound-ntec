import { describe, it, expect } from "vitest";
import { missingVariables, renderSegments, renderText, sampleValues, withoutRetired } from "@/lib/outbound/render-template";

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

describe("withoutRetired", () => {
  it("[RAPPORT] alone on its line drops the line; inline it just disappears; never missing", () => {
    expect(withoutRetired("Oi!\n\n[RAPPORT]\n\nTudo bem?")).toBe("Oi!\n\nTudo bem?");
    expect(withoutRetired("[RAPPORT] Oi [FIRST NAME]")).toBe("Oi [FIRST NAME]");
    expect(renderText("Oi [FIRST NAME]!\n[RAPPORT]\nAbraço", { "[FIRST NAME]": "Ana" })).toBe("Oi Ana!\nAbraço");
    expect(missingVariables("Oi\n\n[RAPPORT]", {})).toEqual([]);
  });
});
