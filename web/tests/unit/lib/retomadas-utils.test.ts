import { describe, it, expect } from "vitest";
import { closeMessage, lateLabel, rescheduleError, restartMessage, resumptionStats } from "@/frontend/(user-protected)/retomadas/_utils/resumptions";

describe("retomadas utils", () => {
  it("badge and header numbers", () => {
    expect(lateLabel(0)).toBe("Retomar hoje");
    expect(lateLabel(1)).toBe("Retomar: atrasada 1 dia");
    expect(lateLabel(3)).toBe("Retomar: atrasada 3 dias");
    expect(resumptionStats([{ lateDays: 0 }, { lateDays: 2 }, { lateDays: 5 }])).toEqual({ total: 3, late: 2 });
  });
  it("toasts", () => {
    expect(restartMessage("Sofia Martins", 2, "LinkedIn 1")).toBe("Sofia recomeçou a cadência (rodada 2). LinkedIn 1 entra na fila hoje.");
    expect(restartMessage("Sofia", 3, null)).toBe("Sofia recomeçou a cadência (rodada 3).");
    expect(closeMessage("Renato Alves")).toBe("Abordagem de Renato encerrada.");
  });
  it("new date: from today on", () => {
    expect(rescheduleError("2026-12-04", "2026-12-05")).toMatch(/antes de hoje/);
    expect(rescheduleError("", "2026-12-05")).toMatch(/Escolha/);
    expect(rescheduleError("2026-12-05", "2026-12-05")).toBeNull();
  });
});
