import { describe, expect, it } from "vitest";
import { cardDetail, dealIdFrom, reprocessMessage, since } from "@/frontend/(user-protected)/conciliacao/_utils/pipedrive-ats";

describe("Pipedrive · ATs panel", () => {
  const now = new Date("2026-12-08T15:00:00Z"); // 12:00 in Brasília
  it("since: minutes, hours, yesterday and older, in Brasília", () => {
    expect(since(null, now)).toBe("nunca");
    expect(since("2026-12-08T14:59:40Z", now)).toBe("agora");
    expect(since("2026-12-08T14:55:00Z", now)).toBe("há 5 min");
    expect(since("2026-12-08T12:00:00Z", now)).toBe("há 3 h");
    expect(since("2026-12-07T17:05:00Z", now)).toBe("ontem 14:05");
    expect(since("2026-12-02T17:05:00Z", now)).toBe("02/12 14:05");
  });
  it("card number from a number or the card's link", () => {
    expect(dealIdFrom(" 94331 ")).toBe(94331);
    expect(dealIdFrom("https://polijunior.pipedrive.com/deal/94331")).toBe(94331);
    expect(dealIdFrom("abc")).toBeNull();
    expect(dealIdFrom("0")).toBeNull();
  });
  it("row detail and toast text", () => {
    expect(cardDetail({ reason: null, issues: [] })).toBe("—");
    expect(cardDetail({ reason: "sem task", issues: ["Suborigem vazia"] })).toBe("sem task · Suborigem vazia");
    expect(reprocessMessage({ deal: 1, state: "PENDING", reason: "sem task" })).toBe("Card 1: pendente (sem task).");
    expect(reprocessMessage({ deal: 1, state: "REGISTERED" })).toBe("Card 1: registrada.");
  });
});
