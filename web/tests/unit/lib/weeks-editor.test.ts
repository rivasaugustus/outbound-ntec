import { describe, it, expect } from "vitest";
import { changedWeeks, currentWeekId, firstWeekOf, isPast, nextWeekFrom, toDraft, type WeekDraft } from "@/frontend/(user-protected)/ciclos/_utils/weeks";

const w = (n: number, start: string, end: string, over: Partial<WeekDraft> = {}): WeekDraft =>
  ({ id: `w${n}`, number: n, startsOn: start, endsOn: end, meetingOn: start, companyTarget: 10, atTarget: 12, ...over });

describe("weeks editor helpers", () => {
  it("toDraft slices ISO dates", () => {
    expect(toDraft({ id: "a", cycleId: "c", number: 1, startsOn: "2026-10-06T00:00:00.000Z", endsOn: "2026-10-10T00:00:00.000Z", meetingOn: null, companyTarget: 8, atTarget: null }))
      .toEqual({ id: "a", number: 1, startsOn: "2026-10-06", endsOn: "2026-10-10", meetingOn: null, companyTarget: 8, atTarget: null });
  });

  it("isPast and currentWeekId use the header rule", () => {
    const weeks = [w(7, "2026-11-17", "2026-11-21"), w(8, "2026-11-24", "2026-11-28"), w(9, "2026-12-01", "2026-12-05")];
    expect(isPast(weeks[0], "2026-11-30")).toBe(true);
    expect(isPast(weeks[1], "2026-11-28")).toBe(false);
    expect(currentWeekId(weeks, "2026-11-30")).toBe("w8"); // Sunday keeps S08
    expect(currentWeekId(weeks, "2026-11-01")).toBe("w7"); // before the first: first
    expect(currentWeekId([], "2026-11-01")).toBeNull();
  });

  it("changedWeeks returns only changed fields, in week order", () => {
    const orig = [w(8, "2026-11-24", "2026-11-28"), w(9, "2026-12-01", "2026-12-05")];
    const edited = [{ ...orig[1], atTarget: 14 }, { ...orig[0], endsOn: "2026-11-27", companyTarget: null }];
    expect(changedWeeks(orig, edited)).toEqual([
      { id: "w8", number: 8, changes: { endsOn: "2026-11-27", companyTarget: null } },
      { id: "w9", number: 9, changes: { atTarget: 14 } },
    ]);
    expect(changedWeeks(orig, orig)).toEqual([]);
  });

  it("nextWeekFrom shifts every date by 7 days and keeps targets", () => {
    expect(nextWeekFrom(w(11, "2026-12-15", "2026-12-19", { meetingOn: "2026-12-15" }))).toEqual({
      startsOn: "2026-12-22", endsOn: "2026-12-26", meetingOn: "2026-12-22", companyTarget: 10, atTarget: 12,
    });
  });

  it("firstWeekOf uses the cycle's first five days", () => {
    expect(firstWeekOf("2027-02-01T00:00:00.000Z")).toEqual({ startsOn: "2027-02-01", endsOn: "2027-02-05", meetingOn: "2027-02-01", companyTarget: null, atTarget: null });
  });
});

import { overlapMessage, overlappingCycle } from "@/frontend/(user-protected)/ciclos/_utils/cycles";

describe("overlappingCycle", () => {
  const cycles = [
    { code: "26.2", startsOn: "2026-10-06T00:00:00.000Z", endsOn: "2026-12-19T00:00:00.000Z" },
    { code: "27.0", startsOn: "2027-02-01T00:00:00.000Z", endsOn: null },
  ];
  it("finds overlaps, including open-ended cycles, and inclusive edges", () => {
    expect(overlappingCycle(cycles, "2026-12-14", "2027-01-30")?.code).toBe("26.2");
    expect(overlappingCycle(cycles, "2026-12-19", "2026-12-20")?.code).toBe("26.2");
    expect(overlappingCycle(cycles, "2026-12-20", "2027-01-30")).toBeNull();
    expect(overlappingCycle(cycles, "2027-06-01", null)?.code).toBe("27.0");
  });
  it("message matches the prototype", () => {
    expect(overlapMessage(cycles[0])).toBe("As datas se sobrepõem ao 26.2 (06/10 a 19/12). Comece depois de 19/12.");
  });
});
