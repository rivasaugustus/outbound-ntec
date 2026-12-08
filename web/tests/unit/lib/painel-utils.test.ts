import { describe, it, expect } from "vitest";
import { barWidth, headerStats, highlights, lateRows, onTimeLow, paceText, pctOf, rateRows, weekLabel, weekLateRows, weekOptions } from "@/frontend/(user-protected)/painel/_utils/painel";
import { SAMPLE_PANEL as P } from "@/frontend/componentes/_components/GalleryPainel";

const pace = (o: Partial<typeof P.pace>) => ({ ...P.pace, ...o });

describe("painel utils", () => {
  it("week label and percentages", () => {
    expect(weekLabel(P.week)).toBe("S03 · 07/12 a 11/12");
    expect(pctOf({ n: 1, d: 8, pct: 12.5 })).toBe("12,5%");
    expect(pctOf({ n: 0, d: 0, pct: null })).toBe("—");
  });
  it("pace text: missing + days and rhythm; no target; met; first day", () => {
    expect(paceText(P.pace)).toEqual({ title: "Faltam 6 · 3 dias úteis", detail: "Ritmo da semana: 2,5 ATs por dia útil. Para bater a meta, 2,0 por dia." });
    expect(paceText(pace({ target: null, missing: null })).title).toBe("6 ATs na semana");
    expect(paceText(pace({ missing: 0, done: 12 })).title).toBe("Meta batida");
    expect(paceText(pace({ perDay: null, left: 1 })).detail).toMatch(/^Ainda sem ritmo/);
    expect(paceText(pace({ left: 1 })).title).toBe("Faltam 6 · 1 dia útil");
  });
  it("week picker: most recent first, today's week marked", () => {
    expect(weekOptions(P.weeks, P.today).map((o) => o.label)).toEqual(["S03 · 07/12 a 11/12 (atual)", "S02 · 30/11 a 04/12", "S01 · 23/11 a 27/11"]);
  });
  it("a week already over: how it ended, no days left", () => {
    expect(paceText(pace({ left: 0, missing: 4, done: 8 }), true)).toEqual({ title: "8 de 12 ATs", detail: "Faltaram 4 ATs para a meta. Ritmo: 2,5 ATs por dia útil." });
    expect(paceText(pace({ missing: 0, done: 12 }), true).title).toBe("Meta batida");
    expect(paceText(pace({ target: null, missing: null }), true).detail).toBe("Esta semana não teve meta de ATs.");
    expect(weekLateRows(P.hunters).every((h, i, a) => h.lateTouches > 0 && (i === 0 || a[i - 1].lateTouches >= h.lateTouches))).toBe(true);
    expect(headerStats(P).lateInWeek).toBe(P.hunters.reduce((s, h) => s + h.lateTouches, 0));
  });
  it("late hunters, worst first; on time under 80% is flagged", () => {
    expect(lateRows(P.hunters).map((h) => h.name)).toEqual(["Bruno Lima", "Diego Souza", "Júlia Alves"]);
    expect([onTimeLow({ n: 29, d: 40, pct: 72.5 }), onTimeLow({ n: 36, d: 40, pct: 90 }), onTimeLow({ n: 0, d: 0, pct: null })]).toEqual([true, false, false]);
  });
  it("rate rows by step, channel and template; bars on 0–20%", () => {
    expect(rateRows(P.rates, "step").map((r) => r.label)).toEqual(["Antes do 1º toque", "Conexão", "WhatsApp 1"]);
    expect(rateRows(P.rates, "channel").map((r) => r.label)).toEqual(["LinkedIn", "WhatsApp"]);
    expect(rateRows(P.rates, "template").map((r) => r.label)).toEqual(["IN01 v2"]);
    expect([barWidth({ n: 1, d: 10, pct: 10 }), barWidth({ n: 1, d: 2, pct: 50 }), barWidth({ n: 0, d: 0, pct: null })]).toEqual([50, 100, 0]);
  });
  it("highlights: top sector, best step with volume, prospect → AT", () => {
    expect(highlights(P)).toEqual([
      { label: "Setor que mais converte", value: "Saúde", detail: "50,0% · 7 de 14 positivas" },
      { label: "Toque com mais resposta", value: "WhatsApp 1", detail: "12,9% · 18 de 140" },
      { label: "Prospect → AT no ciclo", value: "5,2%", detail: "11 de 210" },
    ]);
  });
  it("header stats", () => {
    expect(headerStats(P)).toMatchObject({ ats: 6, target: 12, missing: 6, left: 3, late: 9 });
  });
});
