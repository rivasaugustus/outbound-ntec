import { describe, it, expect } from "vitest";
import { confirmText, hunterOptions, levelTone, sentAs } from "@/frontend/(user-protected)/conciliacao/_utils/reconciliation";
import { sectionCount } from "@/components/app/shell/useNavCounts";
import { NAV } from "@/lib/nav";

describe("Conciliação helpers", () => {
  it("level tones; what the skill sent", () => {
    expect([levelTone("alta"), levelTone("média"), levelTone("baixa")]).toEqual(["ok", "warn", "neutral"]);
    expect(sentAs({ prospectNameRaw: "Pedro Antunes", companyNameRaw: "Mercado Central" })).toBe("Pedro Antunes · Mercado Central");
    expect(sentAs({ prospectNameRaw: "Pedro Antunes", companyNameRaw: null })).toBe("Pedro Antunes");
  });
  it("the confirm says what changes and that it can't be undone", () => {
    const t = confirmText({ prospectNameRaw: "Pedro Antunes", companyNameRaw: "Mercado Central" }, { contactName: "Pedro Antunes Filho", companyName: "Mercadão Central", hunter: "Carla" });
    expect(t).toContain("abordagem de Pedro Antunes Filho (Mercadão Central), do hunter Carla");
    expect(t).toContain("Não dá para desfazer");
  });
  it("hunters: active people with a prospecting role, by name", () => {
    const p = (id: string, displayName: string, roles: string[], active = true) => ({ id, displayName, roles, active });
    expect(hunterOptions([p("z", "Zeca", ["HUNTER"]), p("a", "Ana", ["INGRESSANTE"]), p("c", "Cris", ["CN"]), p("o", "Old", ["HUNTER"], false)]))
      .toEqual([{ id: "a", name: "Ana" }, { id: "z", name: "Zeca" }]);
  });
  it("sidebar count: the ATs section sums its routes' counts", () => {
    const ats = NAV.find((s) => s.id === "ats")!;
    expect(sectionCount(ats, { reconciliation: 2 })).toBe(2);
    expect(sectionCount(ats, {})).toBe(0);
    expect(sectionCount(NAV.find((s) => s.id === "inicio")!, { reconciliation: 2 })).toBe(0);
  });
});
