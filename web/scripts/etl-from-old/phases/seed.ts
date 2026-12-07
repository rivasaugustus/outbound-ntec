import type { Target } from "../lib/db";
import { cadenceSteps, holidays, orgConfig, personas, pipedriveStages } from "../../../prisma/seed/ntec";

// The NTec defaults (same data as prisma/seed), loaded into the freshly wiped target. The old app
// kept these as code constants (personas.ts, cadencia.ts, pipedrive.ts); mapping.md takes them from
// there. Old holidays and stage targets are applied on top by the config phase.

export async function seedDefaults(db: Target) {
  await db.orgConfig.create({ data: { id: 1, ...orgConfig } });
  await db.cadenceStep.createMany({ data: cadenceSteps.map((s) => ({ ...s })) });
  for (const p of personas) {
    const { rules, priority, ...data } = p;
    const persona = await db.persona.create({ data });
    await db.personaRule.createMany({ data: rules.map((pattern, i) => ({ personaId: persona.id, pattern, priority: priority + i })) });
  }
  await db.pipedriveStage.createMany({ data: pipedriveStages.map((s) => ({ ...s })) });
  await db.holiday.createMany({ data: holidays.map(([date, name]) => ({ date: new Date(`${date}T00:00:00Z`), name })) });
}
