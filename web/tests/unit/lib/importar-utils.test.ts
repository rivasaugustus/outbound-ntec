import { describe, it, expect } from "vitest";
import { importCounts, initialChoices, lotNote, toCommitRows } from "@/frontend/(user-protected)/importar/_utils/import";

const row = (key: string, status: "new" | "duplicate" | "filtered" | "noDate" | "blocked", over = {}) => ({
  key, name: key, headline: `${key} na Acme`, connectedAt: "2026-11-26", jobTitle: "CEO", status,
  company: { id: "acme", name: "Acme" }, companyGuess: null, blockedNote: null, persona: { id: "p-ex", label: "Executivo" }, lot: null, ...over,
});

describe("import review", () => {
  const rows = [row("a", "new"), row("b", "duplicate"), row("c", "filtered"), row("d", "noDate"), row("e", "blocked"), row("f", "new", { company: null })];

  it("counts and initial selection", () => {
    expect(importCounts(rows)).toEqual({ new: 3, duplicate: 1, outOfFilter: 1, blocked: 1 });
    const c = initialChoices(rows);
    expect([c.a.selected, c.b.selected, c.c.selected, c.d.selected, c.e.selected, c.f.selected]).toEqual([true, false, false, true, false, true]);
    expect(c.f.companyId).toBeNull();
  });

  it("payload: selected importable rows (undated included); persona only when changed", () => {
    const c = initialChoices(rows);
    c.d = { ...c.d, selected: false };
    c.f = { ...c.f, personaId: "p-op" };
    expect(toCommitRows(rows, c)).toEqual([
      { name: "a", headline: "a na Acme", jobTitle: "CEO", connectedAt: "2026-11-26", companyId: "acme", personaId: null },
      { name: "f", headline: "f na Acme", jobTitle: "CEO", connectedAt: "2026-11-26", companyId: null, personaId: "p-op" },
    ]);
    c.a = { ...c.a, selected: false };
    expect(toCommitRows(rows, c).map((r) => r.name)).toEqual(["f"]);
    c.d = { ...c.d, selected: true };
    expect(toCommitRows(rows, c).map((r) => r.name)).toEqual(["d", "f"]);
  });
});

describe("lotNote", () => {
  it("the n-1 lot is quiet; any other lot warns; no lot → nothing", () => {
    expect(lotNote({ number: 7, expected: true })).toEqual({ text: "lote S07", warn: false });
    expect(lotNote({ number: 8, expected: false })).toEqual({ text: "lote S08: o esperado é a semana passada", warn: true });
    expect(lotNote(null)).toBeNull();
  });
});
