import { NextRequest } from "next/server";

import { handleRoute, parseBody } from "@/utils/api/server";
import { CONFIGURATORS } from "@/lib/auth/access";
import { idSchema, updateWeekSchema } from "@/backend/schemas";
import { deleteWeek, updateWeek } from "@/backend/services/weeks";

type Ctx = { params: Promise<{ id: string }> };

export async function PATCH(request: NextRequest, { params }: Ctx) {
  return handleRoute(request, CONFIGURATORS, async () => {
    const id = idSchema.parse((await params).id);
    return updateWeek(id, await parseBody(request, updateWeekSchema));
  });
}

export async function DELETE(request: NextRequest, { params }: Ctx) {
  return handleRoute(request, CONFIGURATORS, async () => deleteWeek(idSchema.parse((await params).id)));
}
