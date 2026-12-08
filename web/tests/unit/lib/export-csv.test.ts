import { describe, it, expect } from "vitest";
import { brDate, brDateTime, contactsRows, cycleRankingRows, dec, toCsv, weeklyRankingRows, type ExportApproach } from "@/lib/outbound/export-csv";

const d = (s: string) => new Date(`${s}T00:00:00.000Z`);

describe("CSV basics", () => {
  it("quotes every cell, doubles quotes, CRLF lines", () => {
    expect(toCsv([["a", 'diz "oi"', null, 3]])).toBe('"a","diz ""oi""","","3"\r\n');
  });
  it("BR dates (date-only and São Paulo timestamps) and comma decimals", () => {
    expect([brDate("2026-12-09"), brDate(d("2026-12-09")), brDate(null)]).toEqual(["09/12/2026", "09/12/2026", ""]);
    expect(brDateTime(new Date("2026-12-10T01:30:00Z"))).toBe("09/12/2026 22:30");
    expect([dec(16.134), dec(0.94268, 3)]).toEqual(["16,13", "0,943"]);
  });
});

describe("contactsRows", () => {
  const a: ExportApproach = {
    cycle: "26.2", hunter: "Ana Ribeiro", status: "CONVERSATION", currentRound: 2, connectedOn: d("2026-11-02"), cadenceStartOn: d("2026-11-03"),
    importedAt: new Date("2026-11-02T13:00:00Z"), closedAt: null, closeReason: null,
    contact: { name: "Carla Nunes", jobTitle: "Gerente", headline: "", phone: null, linkedinUrl: null, persona: "Owner da Operação", company: null, sector: null, subsector: null },
    touches: [
      { round: 1, step: 1, sentOn: d("2026-11-03"), skipped: false, isLate: true },
      { round: 2, step: 1, sentOn: d("2026-11-20"), skipped: false, isLate: false },
      { round: 2, step: 2, sentOn: null, skipped: true, isLate: false },
    ],
    response: { kind: "POSITIVE", respondedOn: d("2026-11-21"), originStep: 1 }, at: { status: "SCHEDULED", scheduledCurrent: new Date("2026-11-28T13:00:00Z") },
  };
  it("header with one column per step; the current round's sends; labels in Portuguese", () => {
    const [header, row] = contactsRows([a], [{ step: 1, label: "LinkedIn 1" }, { step: 2, label: "WhatsApp 1" }, { step: 3, label: "LinkedIn 2" }]);
    const at = (h: string) => row[header.indexOf(h)];
    expect(header.slice(15, 18)).toEqual(["LinkedIn 1 enviada", "WhatsApp 1 enviada", "LinkedIn 2 enviada"]);
    expect([at("LinkedIn 1 enviada"), at("WhatsApp 1 enviada"), at("LinkedIn 2 enviada")]).toEqual(["20/11/2026", "pulado", ""]);
    expect([at("Empresa"), at("Status"), at("Rodada"), at("Toques atrasados"), at("Resposta"), at("AT"), at("Reunião")]).toEqual(["sem empresa", "Em conversa", 2, 1, "Positiva", "Marcada", "28/11/2026 10:00"]);
    expect(row).toHaveLength(header.length);
  });
});

describe("ranking rows", () => {
  const r = { name: "Ana", position: 1, score: 25.93, points: 23.1, M: 4, C: 5, R: 5, A: 2, P: 1, noShows: 0 };
  it("cycle (sum) and per week", () => {
    expect(cycleRankingRows("26.2", [{ ...r, weeks: 3, weeksWon: 2 }])[1]).toEqual(["26.2", 1, "Ana", "25,93", "23,10", 4, 5, 5, 2, 1, 0, 3, 2]);
    expect(weeklyRankingRows("26.2", [{ number: 5, monday: "2026-12-07", sunday: "2026-12-13", ranking: [{ ...r, f: 1.1224 }] }])[1])
      .toEqual(["26.2", "S05", "07/12/2026", "13/12/2026", 1, "Ana", "25,93", "23,10", "1,122", 4, 5, 5, 2, 1, 0]);
  });
});
