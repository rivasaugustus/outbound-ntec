import { NextRequest } from "next/server";

import { getActorMemberId, handleRoute, parseBody } from "@/utils/api/server";
import { createResumptionSchema } from "@/backend/schemas";
import { createResumption, listDueResumptions } from "@/backend/services/resumptions";
import { PROSPECTORS } from "@/lib/auth/access";

// Retomadas due by today (the caller's).
export async function GET(request: NextRequest) {
  return handleRoute(request, PROSPECTORS, async () => listDueResumptions(await getActorMemberId(request)));
}

// "Retomar depois": out of the cadence queue until the date (or moves the pending one).
export async function POST(request: NextRequest) {
  return handleRoute(request, PROSPECTORS, async () => {
    const input = await parseBody(request, createResumptionSchema);
    return createResumption(input, { memberId: await getActorMemberId(request) });
  }, 201);
}
