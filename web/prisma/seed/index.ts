// `pnpm --filter web exec prisma db seed` (Prisma 7 não roda seed automaticamente).
// Idempotente: pode rodar de novo sem duplicar. Não apaga nada que não esteja aqui.
import "dotenv/config";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "../../src/generated/prisma/client";
import { cadenceSteps, holidays, orgConfig, personas, pipedriveStages } from "./ntec";

const prisma = new PrismaClient({ adapter: new PrismaPg({ connectionString: process.env.DIRECT_URL }) });

async function main() {
  await prisma.orgConfig.upsert({ where: { id: 1 }, update: orgConfig, create: { id: 1, ...orgConfig } });

  for (const s of cadenceSteps) {
    await prisma.cadenceStep.upsert({ where: { step: s.step }, update: s, create: s });
  }

  for (const p of personas) {
    const { rules, priority, ...data } = p;
    const persona = await prisma.persona.upsert({ where: { code: p.code }, update: data, create: data });
    await prisma.personaRule.deleteMany({ where: { personaId: persona.id } });
    await prisma.personaRule.createMany({
      data: rules.map((pattern, i) => ({ personaId: persona.id, pattern, priority: priority + i })),
    });
  }

  for (const st of pipedriveStages) {
    await prisma.pipedriveStage.upsert({ where: { stageId: st.stageId }, update: st, create: st });
  }

  for (const [date, name] of holidays) {
    const d = new Date(`${date}T00:00:00Z`);
    await prisma.holiday.upsert({ where: { date: d }, update: { name }, create: { date: d, name } });
  }

  const counts = {
    org_config: await prisma.orgConfig.count(),
    cadence_step: await prisma.cadenceStep.count(),
    persona: await prisma.persona.count(),
    persona_rule: await prisma.personaRule.count(),
    pipedrive_stage: await prisma.pipedriveStage.count(),
    holiday: await prisma.holiday.count(),
  };
  console.log("seed ok:", counts);
}

main()
  .catch((e) => { console.error(e); process.exit(1); })
  .finally(() => prisma.$disconnect());
