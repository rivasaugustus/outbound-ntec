import prisma from "@/backend/services/db";
import { buildMessage, manualIn, messageValues, MANUAL, type Values } from "@/lib/outbound/message";
import type { GrammaticalGender } from "@/generated/prisma/enums";
import type { CadenceContext, PlanApproach } from "./context";
import { templatePicker } from "./touches";

// The message of each queue item (A3b): the same template the touch will stamp (templatePicker),
// the values the server knows, and what is still missing. The browser adds [DIA_SUGERIDO]
// (from the calendars) and builds the final text with lib/outbound/message.ts.

/** Contact fields the message needs (merged into the queue's select). */
export const messageContactSelect = {
  name: true, jobTitle: true,
  company: { select: { id: true, name: true, gender: true, sectorId: true, subsectorId: true, sector: { select: { pain: true, name: true } }, subsector: { select: { pain: true, name: true } } } },
} as const;

type MessageApproach = PlanApproach & {
  contact: { name: string; jobTitle: string; company: { name: string; gender: GrammaticalGender; sectorId: string; subsectorId: string | null; sector: { pain: string | null }; subsector: { pain: string | null } | null } | null };
};

export type ItemMessage = {
  templateId: string; code: string; version: number; body: string; values: Values;
  /** Manual fields to show ([DIA_SUGERIDO]). */
  manual: string[];
  /** Data the contact lacks (company, job title, sector pain…): fix before sending. Manual fields not included. */
  missing: string[];
} | null;

/** Builds message factories for one hunter, one moment and the approaches of the queue. */
export async function messageMaker(memberId: string, approaches: readonly PlanApproach[], ctx: CadenceContext, now: Date) {
  const [pick, hunter] = await Promise.all([
    templatePicker(memberId, approaches),
    prisma.member.findUniqueOrThrow({ where: { id: memberId }, select: { displayName: true, messageName: true, gender: true } }),
  ]);
  return (a: MessageApproach, step: number): ItemMessage => {
    const t = pick(a, step);
    if (!t) return null;
    const c = a.contact.company;
    const values = messageValues({
      contact: { name: a.contact.name, jobTitle: a.contact.jobTitle },
      company: c ? { name: c.name, gender: c.gender, pain: c.subsector?.pain?.trim() || c.sector.pain } : null,
      hunter, timezone: ctx.timezone, now,
    });
    const missing = buildMessage(t.body, values).missing.filter((v) => !(MANUAL as readonly string[]).includes(v));
    // no company is always missing, even if the text doesn't name it (old app missingForMessage):
    // templates by sector and the company lock (B5) need it
    if (!c && !missing.includes("[EMPRESA]")) missing.unshift("[EMPRESA]");
    return { templateId: t.id, code: t.code, version: t.version, body: t.body, values, manual: manualIn(t.body), missing };
  };
}
