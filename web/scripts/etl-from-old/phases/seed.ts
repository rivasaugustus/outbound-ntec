import type { Target } from "../lib/db";
import { holidays, orgConfig, personas, pipedriveStages } from "../../../prisma/seed/ntec";

// The NTec defaults (same data as prisma/seed), loaded into the freshly wiped target. The old app
// kept these as code constants (personas.ts, cadencia.ts, pipedrive.ts); mapping.md takes them from
// there. Old holidays and stage targets are applied on top by the config phase.

// The old app's 5 steps: its touches keep their step numbers. The call step (migration
// 20261213000100_cadence_call_step) came after the cutover; after a new load, re-run that migration's SQL.
const OLD_APP_STEPS = [
  { step: 1, label: "LinkedIn 1", channel: "LINKEDIN", offsetBusinessDays: 0 },
  { step: 2, label: "WhatsApp 1", channel: "WHATSAPP", offsetBusinessDays: 1 },
  { step: 3, label: "LinkedIn 2", channel: "LINKEDIN", offsetBusinessDays: 1 },
  { step: 4, label: "WhatsApp 2", channel: "WHATSAPP", offsetBusinessDays: 1 },
  { step: 5, label: "LinkedIn 3", channel: "LINKEDIN", offsetBusinessDays: 1 },
] as const;

export async function seedDefaults(db: Target) {
  await db.orgConfig.create({ data: { id: 1, ...orgConfig } });
  await db.cadenceStep.createMany({ data: OLD_APP_STEPS.map((s) => ({ ...s })) });
  for (const p of personas) {
    const { rules, priority, ...data } = p;
    const persona = await db.persona.create({ data });
    await db.personaRule.createMany({ data: rules.map((pattern, i) => ({ personaId: persona.id, pattern, priority: priority + i })) });
  }
  await db.pipedriveStage.createMany({ data: pipedriveStages.map((s) => ({ ...s })) });
  await db.holiday.createMany({ data: holidays.map(([date, name]) => ({ date: new Date(`${date}T00:00:00Z`), name })) });
}
