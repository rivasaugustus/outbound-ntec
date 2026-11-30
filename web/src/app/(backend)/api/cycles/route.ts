import { NextRequest } from "next/server";

import { handleRoute, parseBody } from "@/utils/api/server";
import { CONFIGURATORS } from "@/lib/auth/access";
import { createCycleSchema } from "@/backend/schemas";
import { createCycle, listCycles } from "@/backend/services/cycles";

// Read: anyone logged in (header shows the active cycle). Write: LO only (B3).
export async function GET(request: NextRequest) {
  return handleRoute(request, undefined, () => listCycles());
}

export async function POST(request: NextRequest) {
  return handleRoute(request, CONFIGURATORS, async () => createCycle(await parseBody(request, createCycleSchema)), 201);
}
