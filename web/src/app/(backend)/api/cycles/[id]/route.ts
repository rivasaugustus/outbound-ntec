import { NextRequest } from "next/server";

import { handleRoute, parseBody } from "@/utils/api/server";
import { CONFIGURATORS } from "@/lib/auth/access";
import { idSchema, updateCycleSchema } from "@/backend/schemas";
import { deleteCycle, getCycle, updateCycle } from "@/backend/services/cycles";

type Ctx = { params: Promise<{ id: string }> };

export async function GET(request: NextRequest, { params }: Ctx) {
  return handleRoute(request, undefined, async () => getCycle(idSchema.parse((await params).id)));
}

export async function PATCH(request: NextRequest, { params }: Ctx) {
  return handleRoute(request, CONFIGURATORS, async () => {
    const id = idSchema.parse((await params).id);
    return updateCycle(id, await parseBody(request, updateCycleSchema));
  });
}

// Only a PLANNED cycle with no weeks and no people (mistakes, test data).
export async function DELETE(request: NextRequest, { params }: Ctx) {
  return handleRoute(request, CONFIGURATORS, async () => deleteCycle(idSchema.parse((await params).id)));
}
