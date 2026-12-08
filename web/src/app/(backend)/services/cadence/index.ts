import prisma from "@/backend/services/db";
import { forgetCadenceConfig } from "@/backend/services/queue/context";
import type { SaveCadenceInput } from "@/backend/schemas";
import { ApiError } from "@/utils/api/server/apiError";

// B8/B9: one cadence structure. Future touch dates are never stored (computed from the last touch
// + offsetBusinessDays), so a change applies to every approach in progress automatically.
// Touches keep their step number and channel, so steps are never renumbered or deleted:
// edit, deactivate, or append a new one.

export async function getCadence() {
  const [steps, inProgress] = await Promise.all([
    prisma.cadenceStep.findMany({ orderBy: { step: "asc" } }),
    prisma.approach.count({ where: { status: "IN_CADENCE" } }),
  ]);
  return { steps, inProgress };
}

export async function saveCadence({ steps }: SaveCadenceInput) {
  const existing = await prisma.cadenceStep.findMany({ select: { step: true } });
  if (steps.length < existing.length) {
    throw new ApiError(400, "Passos não podem ser removidos (os toques guardam o número do passo): desative o passo");
  }
  await prisma.$transaction(
    steps.map(({ step, ...data }) => prisma.cadenceStep.upsert({ where: { step }, update: data, create: { step, ...data } }))
  );
  forgetCadenceConfig();
  return getCadence();
}
