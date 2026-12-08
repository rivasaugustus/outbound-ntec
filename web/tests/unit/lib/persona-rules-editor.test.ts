import { describe, it, expect } from "vitest";
import { draftsFrom, isValidRegex, testDrafts, toPayload } from "@/frontend/(user-protected)/personas/_utils/rules";

const personas = [
  { id: "c", code: "c_level", label: "C-Level", isDefault: false, active: true, rules: [{ pattern: "\\bdiretor", priority: 2 }] },
  { id: "o", code: "owner_op", label: "Owner da Operação", isDefault: true, active: true, rules: [{ pattern: "\\bgerente", priority: 1 }] },
];

describe("persona rules editor", () => {
  it("drafts come ordered by priority; payload renumbers 1..n", () => {
    const d = draftsFrom(personas);
    expect(d.map((r) => r.pattern)).toEqual(["\\bgerente", "\\bdiretor"]);
    expect(toPayload(d)).toEqual([{ personaId: "o", pattern: "\\bgerente", priority: 1 }, { personaId: "c", pattern: "\\bdiretor", priority: 2 }]);
  });

  it("tests unsaved drafts: first matching rule wins, accents ignored, else the default", () => {
    const d = draftsFrom(personas);
    expect(testDrafts("Diretor de Operações", d, personas)).toEqual({ label: "C-Level", rule: 2 });
    expect(testDrafts("Gerente e Diretor", d, personas)).toEqual({ label: "Owner da Operação", rule: 1 });
    expect(testDrafts("Estagiário", d, personas)).toEqual({ label: "Owner da Operação", rule: null });
  });

  it("skips invalid regexes", () => {
    expect(isValidRegex("(ceo")).toBe(false);
    expect(isValidRegex("")).toBe(false);
    expect(testDrafts("ceo", [{ key: "x", personaId: "c", pattern: "(ceo" }], personas)).toEqual({ label: "Owner da Operação", rule: null });
  });
});
