import { describe, it, expect } from "vitest";
import { lotView, lotWeekId, mostFrequent, sumLots } from "@/lib/outbound/lot";
import { lotCells } from "@/frontend/(user-protected)/evolucao/_utils/evolucao";
import { importsText } from "@/frontend/(user-protected)/painel/_utils/painel";

const d = (ymd: string) => new Date(`${ymd}T00:00:00.000Z`);
const weeks = [
  { id: "w1", cycleId: "c1", startsOn: d("2026-11-09"), endsOn: d("2026-11-13") },
  { id: "h1", cycleId: "hack", startsOn: d("2026-11-09"), endsOn: d("2026-11-13") }, // an overlapping hackathon
];

describe("lotWeekId", () => {
  it("the prospection's week; without one, the week of the approach's cycle that holds the day; no company → none", () => {
    expect(lotWeekId({ cycleId: "c1", companyProspection: { weekId: "w0", prospectedOn: d("2026-11-10") } }, weeks)).toBe("w0");
    expect(lotWeekId({ cycleId: "c1", companyProspection: { weekId: null, prospectedOn: d("2026-11-13") } }, weeks)).toBe("w1");
    expect(lotWeekId({ cycleId: "hack", companyProspection: { weekId: null, prospectedOn: d("2026-11-10") } }, weeks)).toBe("h1");
    expect(lotWeekId({ cycleId: "c1", companyProspection: { weekId: null, prospectedOn: d("2026-11-14") } }, weeks)).toBeNull(); // Saturday
    expect(lotWeekId({ cycleId: "c1", companyProspection: null }, weeks)).toBeNull();
  });
});

describe("mostFrequent", () => {
  it("sums the weights; ties keep the first; empty → null", () => {
    expect(mostFrequent([{ key: "a", n: 3 }, { key: "b", n: 2 }, { key: "b", n: 2 }])).toBe("b");
    expect(mostFrequent([{ key: "a", n: 2 }, { key: "b", n: 2 }])).toBe("a");
    expect(mostFrequent([])).toBeNull();
  });
});

describe("lot totals", () => {
  const row = { companies: 10, contacts: 25, sent: 50, replies: 5, positive: 2, ats: 1, discarded: 1 };
  it("sums rows and adds the rates", () => {
    const v = lotView(sumLots([row, { ...row, companies: 5, contacts: 5 }]));
    expect(v).toMatchObject({ companies: 15, contacts: 30, sent: 100, replies: 10, contactsPerCompany: 2, replyRate: { pct: 10 }, positiveRate: { pct: 4 }, contactToAt: { n: 2, d: 30, pct: 6.7 } });
    expect(lotView(sumLots([]))).toMatchObject({ contactsPerCompany: null, replyRate: { pct: null } });
  });
  it("Evolução row cells", () => {
    expect(lotCells(lotView(row))).toEqual(["10", "25", "2,5", "50", "10,0% (5)", "2", "1", "4,0%"]);
  });
});

describe("importsText", () => {
  it("splits the week's imports by lot", () => {
    expect(importsText({ total: 40, fromPreviousLot: 30, fromThisWeek: 5, older: 1, noLot: 4 }, 1))
      .toBe("40 contatos importados nesta semana: 30 do lote S01, 5 de empresas desta semana, 1 de lotes mais antigos, 4 sem lote (sem empresa ou sem prospecção).");
    expect(importsText({ total: 1, fromPreviousLot: 0, fromThisWeek: 1, older: 0, noLot: 0 }, null)).toBe("1 contato importado nesta semana: 1 de empresas desta semana.");
    expect(importsText({ total: 0, fromPreviousLot: 0, fromThisWeek: 0, older: 0, noLot: 0 }, 1)).toBe("Nenhum contato importado nesta semana ainda.");
  });
});
