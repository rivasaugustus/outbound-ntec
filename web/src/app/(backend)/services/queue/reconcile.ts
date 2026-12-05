import type { Prisma } from "@/generated/prisma/client";
import { planOf, planSelect, type CadenceContext } from "./context";

// When something outside a touch changes what is left of a cadence ("sem WhatsApp" toggled), the
// approach's status has to follow: an in-cadence approach with nothing left closes
// (CADENCE_FINISHED), and the edited approach reopens if that close no longer holds.

export async function reconcileCadence(tx: Prisma.TransactionClient, contactId: string, editedApproachId: string, ctx: CadenceContext, now: Date) {
  const rows = await tx.approach.findMany({
    where: { contactId, OR: [{ status: "IN_CADENCE" }, { id: editedApproachId, status: "DONE", closeReason: "CADENCE_FINISHED" }] },
    select: planSelect,
  });
  for (const a of rows) {
    const plan = planOf(a, ctx);
    if (!plan) continue;
    if (a.status === "IN_CADENCE" && plan.finished) {
      await tx.approach.update({ where: { id: a.id }, data: { status: "DONE", closedAt: now, closeReason: "CADENCE_FINISHED" } });
    } else if (a.status === "DONE" && !plan.finished) {
      await tx.approach.update({ where: { id: a.id }, data: { status: "IN_CADENCE", closedAt: null, closeReason: null } });
    }
  }
}
