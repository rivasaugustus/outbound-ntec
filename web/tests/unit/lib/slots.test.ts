import { describe, it, expect } from "vitest";
import { availableSlots, hoursText, isFree, slotDays, slotStart, slotsText, SLOT_HOURS } from "@/lib/outbound/slots";

const TZ = "America/Sao_Paulo";
const at = (ymd: string, h: number) => slotStart(ymd, h, TZ);
const busy = (ymd: string, from: number, to: number) => ({ start: at(ymd, from).toISOString(), end: at(ymd, to).toISOString() });

describe("slots (A6)", () => {
  it("10 business days from today, skipping weekends and holidays", () => {
    const days = slotDays("2026-12-18", new Set(["2026-12-25"])); // Friday
    expect(days).toHaveLength(10);
    expect(days.slice(0, 3)).toEqual(["2026-12-18", "2026-12-21", "2026-12-22"]);
    expect(days).not.toContain("2026-12-25");
    expect(days).not.toContain("2026-12-24"); // festive eve, national
    expect(days.at(-1)).toBe("2027-01-06");
  });

  it("1-hour slots on the hour, 8h to 18h, in São Paulo time", () => {
    expect(SLOT_HOURS).toEqual([8, 9, 10, 11, 12, 13, 14, 15, 16, 17]);
    expect(at("2026-12-15", 10).toISOString()).toBe("2026-12-15T13:00:00.000Z");
  });

  it("free = no overlap; touching edges are free; an unreadable calendar is never free", () => {
    const b = [busy("2026-12-15", 10, 11)];
    expect(isFree(b, at("2026-12-15", 10), at("2026-12-15", 11))).toBe(false);
    expect(isFree(b, at("2026-12-15", 11), at("2026-12-15", 12))).toBe(true);
    expect(isFree(b, at("2026-12-15", 9), at("2026-12-15", 10))).toBe(true);
    expect(isFree([{ start: at("2026-12-15", 10).toISOString(), end: new Date(at("2026-12-15", 10).getTime() + 30 * 60000).toISOString() }], at("2026-12-15", 10), at("2026-12-15", 11))).toBe(false);
    expect(isFree(null, at("2026-12-15", 9), at("2026-12-15", 10))).toBe(false);
  });

  it("available = hunter free and at least one CN free; CNs without calendar count as unavailable; past slots dropped", () => {
    const day = "2026-12-15";
    const days = availableSlots({
      days: [day], timezone: TZ, now: at(day, 9), // 9h already started
      hunter: [busy(day, 12, 14)],
      cns: [
        { memberId: "cn1", busy: [busy(day, 8, 11)] },
        { memberId: "cn2", busy: [busy(day, 10, 18)] },
        { memberId: "cn3", busy: null },
      ],
    });
    expect(days[0].slots.map((s) => [s.hour, s.cns])).toEqual([
      [11, ["cn1"]], [14, ["cn1"]], [15, ["cn1"]], [16, ["cn1"]], [17, ["cn1"]],
    ]);
    expect(availableSlots({ days: [day], timezone: TZ, now: at(day, 0), hunter: [], cns: [{ memberId: "x", busy: null }] })[0].slots).toEqual([]);
  });

  it("copied text: \"terça (15/12) às 10h ou 14h; quarta (16/12) às 9h\"", () => {
    expect(hoursText([9])).toBe("9h");
    expect(hoursText([9, 10, 14])).toBe("9h, 10h ou 14h");
    expect(slotsText([{ ymd: "2026-12-15", hours: [10, 14] }, { ymd: "2026-12-16", hours: [9] }, { ymd: "2026-12-17", hours: [] }]))
      .toBe("terça (15/12) às 10h ou 14h; quarta (16/12) às 9h");
    expect(slotsText([])).toBe("");
  });
});
