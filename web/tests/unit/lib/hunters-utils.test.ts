import { describe, it, expect } from "vitest";
import { hunterProfile, hunterRows, sectorLine, statusCounts } from "@/frontend/(user-protected)/hunters/_utils/hunters";
import { obligationSignal } from "@/lib/goal-signal";
import { SAMPLE_PANEL } from "@/frontend/componentes/_components/GalleryPainel";
import { SAMPLE_HUNTERS_EVOLUTION as EVO } from "@/frontend/componentes/_components/GalleryHunters";

describe("obligationSignal (Situação)", () => {
  it("companies at the target and nothing late; up to 30% below or < 5 late is near", () => {
    const h = (companies: number, lateToday: number, prospects = true) => obligationSignal({ companies, lateToday, prospects }, 10);
    expect([h(10, 0), h(10, 1), h(7, 4), h(6, 0), h(10, 5)]).toEqual(["ok", "near", "near", "low", "low"]);
  });
  it("no company goal (ingressante or no target): late touches only", () => {
    expect(obligationSignal({ companies: 0, lateToday: 0, prospects: false }, 10)).toBe("ok");
    expect(obligationSignal({ companies: 0, lateToday: 6, prospects: true }, null)).toBe("low");
  });
});

describe("hunterRows", () => {
  it("worst first, then more late; the ingressante has no company goal", () => {
    const rows = hunterRows(SAMPLE_PANEL);
    expect(rows.map((r) => [r.name, r.status])).toEqual([["Bruno Lima", "low"], ["Diego Souza", "low"], ["Júlia Alves", "near"], ["Ana Ribeiro", "ok"]]);
    expect(rows.find((r) => r.memberId === "julia")?.companyGoal).toBeNull();
    expect(statusCounts(rows)).toEqual({ ok: 1, late: 3, total: 4 });
  });
  it("sector line", () => {
    expect(sectorLine({ sector: "Saúde", prospects: true })).toBe("Alocado em Saúde nesta semana");
    expect(sectorLine({ sector: null, prospects: false })).toBe("Sem alocação nesta semana · não prospecta (sem meta de empresas)");
  });
});

describe("hunterProfile", () => {
  it("the gallery's current week agrees with the panel rows (one source for both APIs)", () => {
    for (const h of SAMPLE_PANEL.hunters) {
      const w = hunterProfile(EVO, h.memberId, SAMPLE_PANEL.week.id)!.weeks.find((x) => x.current)!;
      expect([w.ats, w.companies, w.onTime]).toEqual([h.ats, h.companies, h.onTime.pct]);
    }
  });
  it("weeks of the cycle, the panel's week marked, ATs summed", () => {
    const p = hunterProfile(EVO, "ana", "w3")!;
    expect(p.weeks.map((w) => w.ats)).toEqual([2, 3, 3]);
    expect(p.weeks.find((w) => w.current)).toMatchObject({ label: "S03", partial: true });
    expect([p.cycleAts, p.maxAts]).toEqual([8, 3]);
  });
  it("loading → null; a hunter absent from the series → zeros", () => {
    expect(hunterProfile(undefined, "ana", "w3")).toBeNull();
    expect(hunterProfile(EVO, "zed", "w3")).toMatchObject({ cycleAts: 0, maxAts: 1 });
  });
});
