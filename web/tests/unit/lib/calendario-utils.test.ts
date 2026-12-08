import { describe, it, expect } from "vitest";
import { calendarIssue, cellLabel, cnsWithoutCalendar, hunterOptions, namesText, pickedText, slotCount, slotKey, suggestText } from "@/frontend/(user-protected)/calendario/_utils/calendario";
import { SAMPLE_AVAILABILITY as A } from "@/frontend/componentes/_components/GalleryCalendario";

describe("calendario utils (B7)", () => {
  it("counts free slots and labels cells for screen readers", () => {
    expect(slotCount(A.days)).toBe(14);
    const tue = A.days[0];
    expect(cellLabel(tue.ymd, 15, tue.slots[1], A.cns)).toBe("terça 15/12 às 15h: livre com Caio e Lia");
    expect(cellLabel(tue.ymd, 8, undefined, A.cns)).toBe("terça 15/12 às 8h: indisponível");
    expect(namesText(["Ana", "Bia", "Caio"])).toBe("Ana, Bia e Caio");
  });

  it("the gallery sample text is every free slot, in the [DIA_SUGERIDO] format", () => {
    expect(A.text.startsWith("terça (15/12) às 14h, 15h ou 16h; quarta (16/12) às 9h ou 10h; sexta (18/12) às 11h; segunda (21/12)")).toBe(true);
    expect(A.text).not.toContain("quinta (17/12)");
  });

  it("chosen slots in day and hour order, whatever the click order", () => {
    const picked = new Set([slotKey("2026-12-16", 10), slotKey("2026-12-15", 16), slotKey("2026-12-15", 14)]);
    expect(pickedText(A.days, picked)).toBe("terça (15/12) às 14h ou 16h; quarta (16/12) às 10h");
    expect(pickedText(A.days, new Set())).toBe("");
  });

  it("Envios suggestion: first 2 days with slots, up to 3 hours each", () => {
    expect(suggestText(A.days)).toBe("terça (15/12) às 14h, 15h ou 16h; quarta (16/12) às 9h ou 10h");
    expect(suggestText(A.days, 1, 1)).toBe("terça (15/12) às 14h");
    expect(suggestText([])).toBe("");
  });

  it("explains missing calendars", () => {
    expect(calendarIssue(A, true)).toBeNull();
    expect(cnsWithoutCalendar(A)).toEqual(["Rita"]);
    const noHunter = { ...A, hunter: { ...A.hunter, calendar: false } };
    expect(calendarIssue(noHunter, true)).toMatch(/^Sua agenda do Google ainda não está liberada/);
    expect(calendarIssue(noHunter, false)).toBe("A agenda de Ana Ribeiro ainda não está liberada: Ana precisa sair e entrar de novo.");
    expect(calendarIssue({ ...A, cns: [] }, true)).toMatch(/Nenhum CN no ciclo ativo/);
    expect(calendarIssue({ ...A, cns: A.cns.map((c) => ({ ...c, calendar: false })) }, true)).toMatch(/Nenhum CN liberou a agenda/);
  });

  it("leadership picks among the cycle's prospectors", () => {
    const people = [{ id: "z", displayName: "Zeca", roles: ["HUNTER"] }, { id: "c", displayName: "Caio", roles: ["CN"] }, { id: "i", displayName: "Íris", roles: ["INGRESSANTE"] }];
    expect(hunterOptions(people).map((p) => p.id)).toEqual(["i", "z"]);
  });
});
