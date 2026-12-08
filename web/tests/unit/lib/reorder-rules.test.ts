import { describe, it, expect } from "vitest";
import { move, sortPatches } from "@/lib/ui/reorder";
import { ruleWords } from "@/lib/ui/rule-words";

describe("reorder", () => {
  it("moves within bounds only", () => {
    expect(move(["a", "b", "c"], 1, -1)).toEqual(["b", "a", "c"]);
    expect(move(["a", "b", "c"], 2, 1)).toEqual(["a", "b", "c"]);
  });
  it("renumbers by tens, patching only what changed", () => {
    expect(sortPatches([{ id: "a", sort: 0 }, { id: "b", sort: 0 }, { id: "c", sort: 20 }])).toEqual([{ id: "b", sort: 10 }]);
  });
});

const word = (alt: string) => `(?<![a-z0-9])(${alt})(?![a-z0-9])`;

describe("ruleWords", () => {
  it("strips boundaries and inflections", () => {
    expect(ruleWords(word("gerente(s)?|head(s)?|gestor(a|es|as)?|encarregad(o|a|os|as)"))).toEqual({ words: ["gerente", "head", "gestor", "encarregad"], conditional: false });
  });
  it("drops inner lookarounds", () => {
    const r = ruleWords(word("cio|cto|ti|tech lead|arquitet(o|a|os|as)|desenvolvimento(?! de negocios| comercial)"));
    expect(r.words).toEqual(["cio", "cto", "ti", "tech lead", "arquitet", "desenvolvimento"]);
    expect(ruleWords(word("vp|(?<!product |process )owner(s)?")).words).toEqual(["vp", "owner"]);
  });
  it("flags rules that depend on other words in the text", () => {
    expect(ruleWords("^(?=.*(operac|logistic|producao)).*" + word("coordenador(a|es|as)?"))).toEqual({ words: ["coordenador"], conditional: true });
  });
});
