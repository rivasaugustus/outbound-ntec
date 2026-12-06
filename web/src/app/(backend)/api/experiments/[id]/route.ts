import { NextRequest } from "next/server";

import { handleRoute, parseBody } from "@/utils/api/server";
import { CONFIGURATORS, LEADERSHIP } from "@/lib/auth/access";
import { idSchema, updateExperimentSchema } from "@/backend/schemas";
import { deleteExperiment, getExperiment, updateExperiment } from "@/backend/services/experiments";

type Ctx = { params: Promise<{ id: string }> };

export async function GET(request: NextRequest, { params }: Ctx) {
  return handleRoute(request, LEADERSHIP, async () => getExperiment(idSchema.parse((await params).id)));
}

// Name, description, weeks, hunters per variant, status and conclusion (LO).
export async function PATCH(request: NextRequest, { params }: Ctx) {
  return handleRoute(request, CONFIGURATORS, async () => {
    const id = idSchema.parse((await params).id);
    return updateExperiment(id, await parseBody(request, updateExperimentSchema));
  });
}

// Only a test without its own message templates (otherwise finish it).
export async function DELETE(request: NextRequest, { params }: Ctx) {
  return handleRoute(request, CONFIGURATORS, async () => deleteExperiment(idSchema.parse((await params).id)));
}
