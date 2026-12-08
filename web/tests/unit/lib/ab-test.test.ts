import { describe, it, expect } from "vitest";
import { compareVariants } from "@/lib/outbound/ab-test";

const weekIds = ["w9", "w10"]; // the test's weeks, as lot (prospection) weeks
// Ana in A both weeks; Bruno in B only in w10 (w9 he was out of the test)
const variantOf = (w: string, m: string) => (m === "ana" ? "A" : m === "bruno" && w === "w10" ? "B" : null);
const t = (approachId: string, memberId: string, lotWeekId: string | null, step = 1, round = 1) => ({ approachId, memberId, lotWeekId, step, round });

describe("compareVariants", () => {
  it("touches by the hunter's variant in the contact's lot week; replies by their origin touch; ATs by the positive reply", () => {
    const c = compareVariants({
      weekIds, variantOf,
      touches: [
        t("a1", "ana", "w9"), t("a1", "ana", "w9", 2), t("a2", "ana", "w10"),
        t("b1", "bruno", "w9"), // Bruno out of the test in w9
        t("b2", "bruno", "w10"), t("b3", "bruno", "w11"), // lot after the test
        t("a3", "ana", null), // no company: no lot
      ],
      replies: [
        { approachId: "a1", round: 1, originStep: 2, positive: true },
        { approachId: "a2", round: 1, originStep: 1, positive: false },
        { approachId: "b2", round: 1, originStep: 1, positive: true },
        { approachId: "b1", round: 1, originStep: 1, positive: true }, // its touch wasn't in the test
        { approachId: "a1", round: 2, originStep: 1, positive: true }, // round 2 touch not sent
      ],
      ats: [{ approachId: "a1" }, { approachId: "b1" }, { approachId: null }],
    });
    expect(c.get("A")).toMatchObject({ sent: 3, replies: 2, positive: 1, ats: 1, replyRate: { pct: 66.7 }, positiveRate: { pct: 33.3 } });
    expect(c.get("B")).toMatchObject({ sent: 1, replies: 1, positive: 1, ats: 0, atRate: { n: 0, d: 1, pct: 0 } });
  });
  it("the variant follows the lot, not the week of the send: a w10 lot sent the week after the test still counts", () => {
    // the touches carry no send date at all: only the lot decides
    const c = compareVariants({ weekIds, variantOf, touches: [t("b2", "bruno", "w10"), t("b2", "bruno", "w10", 2)], replies: [], ats: [] });
    expect(c.get("B")).toMatchObject({ sent: 2 });
  });
  it("a reply before the 1st touch (no origin) isn't attributed", () => {
    const c = compareVariants({ weekIds, variantOf, touches: [t("a1", "ana", "w9")], replies: [{ approachId: "a1", round: 1, originStep: null, positive: true }], ats: [{ approachId: "a1" }] });
    expect(c.get("A")).toMatchObject({ sent: 1, replies: 0, ats: 0 });
  });
});
