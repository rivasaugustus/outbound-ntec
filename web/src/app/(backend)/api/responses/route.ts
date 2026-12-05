import { NextRequest } from "next/server";

import { getActorMemberId, handleRoute, parseBody } from "@/utils/api/server";
import { createResponseSchema } from "@/backend/schemas";
import { createResponse } from "@/backend/services/responses";
import { PROSPECTORS } from "@/lib/auth/access";

// "Registrar resposta": positive → Conversas, negative → closes the approach.
export async function POST(request: NextRequest) {
  return handleRoute(request, PROSPECTORS, async () => {
    const input = await parseBody(request, createResponseSchema);
    return createResponse(input, { memberId: await getActorMemberId(request) });
  }, 201);
}
