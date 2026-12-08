import { NextRequest } from "next/server";

import { handleRoute, parseBody } from "@/utils/api/server";
import { CONFIGURATORS } from "@/lib/auth/access";
import { createWeekSchema, idSchema } from "@/backend/schemas";
import { createWeek, listWeeks } from "@/backend/services/weeks";

type Ctx = { params: Promise<{ id: string }> };

export async function GET(request: NextRequest, { params }: Ctx) {
  return handleRoute(request, undefined, async () => listWeeks(idSchema.parse((await params).id)));
}

export async function POST(request: NextRequest, { params }: Ctx) {
  return handleRoute(request, CONFIGURATORS, async () => {
    const cycleId = idSchema.parse((await params).id);
    return createWeek(cycleId, await parseBody(request, createWeekSchema));
  }, 201);
}
