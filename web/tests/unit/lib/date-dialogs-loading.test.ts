import { describe, it, expect } from "vitest";
import { createElement, type FunctionComponent } from "react";
import { renderToString } from "react-dom/server";
import { addDaysOrEmpty } from "@/lib/date-only";
import { ResumeDialog } from "@/frontend/(user-protected)/envios/_components/ResumeDialog";
import { RescheduleDialog } from "@/frontend/(user-protected)/retomadas/_components/RescheduleDialog";
import { FollowUpDialog } from "@/frontend/(user-protected)/conversas/_components/FollowUpDialog";

// Plan 003 / P2.3: "RangeError: Invalid time value" took /envios down. The pages keep these dialogs
// mounted and pass `today = ""` while the list is loading; addDays("") threw on mount.
describe("date dialogs while the page is loading", () => {
  const props = { target: null, today: "", onOpenChange: () => {}, onSave: async () => {} };
  const dialogs: [string, FunctionComponent<typeof props>][] = [
    ["ResumeDialog (Envios)", ResumeDialog as FunctionComponent<typeof props>],
    ["RescheduleDialog (Retomadas)", RescheduleDialog as FunctionComponent<typeof props>],
    ["FollowUpDialog (Conversas)", FollowUpDialog as FunctionComponent<typeof props>],
  ];

  it.each(dialogs)("%s mounts with today empty", (_, Dialog) => {
    expect(() => renderToString(createElement(Dialog, props))).not.toThrow();
  });

  it("addDaysOrEmpty: days after today, empty while today hasn't loaded", () => {
    expect(addDaysOrEmpty("2026-12-15", 7)).toBe("2026-12-22");
    expect(addDaysOrEmpty("2026-12-31", 1)).toBe("2027-01-01");
    expect(addDaysOrEmpty("", 7)).toBe("");
  });
});
