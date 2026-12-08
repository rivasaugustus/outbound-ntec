import { describe, it, expect } from "vitest";
import { compareVariants, weekOfDay } from "@/lib/outbound/ab-test";

const weeks = [{ weekId: "w9", from: "2026-12-07", to: "2026-12-13" }, { weekId: "w10", from: "2026-12-14", to: "2026-12-20" }];
// spans as given (the service passes the Week rows, Mon–Fri)
// Ana in A both weeks; Bruno in B only in w10 (w9 he was out of the test)
const variantOf = (w: string, m: string) => (m === "ana" ? "A" : m === "bruno" && w === "w10" ? "B" : null);
const t = (approachId: string, memberId: string, sentOn: string, step = 1, round = 1) => ({ approachId, memberId, sentOn, step, round });

describe("weekOfDay", () => {
  it("Monday → Sunday of each test week; outside → null", () => {
    expect([weekOfDay(weeks, "2026-12-13"), weekOfDay(weeks, "2026-12-14"), weekOfDay(weeks, "2026-12-21")]).toEqual(["w9", "w10", null]);
  });
});

describe("compareVariants", () => {
  it("touches by the hunter's variant that week; replies by their origin touch; ATs by the positive reply", () => {
    const c = compareVariants({
      weeks, variantOf,
      touches: [
        t("a1", "ana", "2026-12-08"), t("a1", "ana", "2026-12-10", 2), t("a2", "ana", "2026-12-15"),
        t("b1", "bruno", "2026-12-09"), // Bruno out of the test in w9
        t("b2", "bruno", "2026-12-16"), t("b3", "bruno", "2026-12-21"), // after the test
      ],
      replies: [
        { approachId: "a1", round: 1, originStep: 2, positive: true },
        { approachId: "a2", round: 1, originStep: 1, positive: false },
        { approachId: "b2", round: 1, originStep: 1, positive: true },
        { approachId: "b1", round: 1, originStep: 1, positive: true }, // its touch wasn't in the test
        { approachId: "a1", round: 2, originStep: 1, positive: true }, // round 2 touch not sent in the test
      ],
      ats: [{ approachId: "a1" }, { approachId: "b1" }, { approachId: null }],
    });
    expect(c.get("A")).toMatchObject({ sent: 3, replies: 2, positive: 1, ats: 1, replyRate: { pct: 66.7 }, positiveRate: { pct: 33.3 } });
    expect(c.get("B")).toMatchObject({ sent: 1, replies: 1, positive: 1, ats: 0, atRate: { n: 0, d: 1, pct: 0 } });
  });
  it("a reply before the 1st touch (no origin) isn't attributed", () => {
    const c = compareVariants({ weeks, variantOf, touches: [t("a1", "ana", "2026-12-08")], replies: [{ approachId: "a1", round: 1, originStep: null, positive: true }], ats: [{ approachId: "a1" }] });
    expect(c.get("A")).toMatchObject({ sent: 1, replies: 0, ats: 0 });
  });
});
