import { NextRequest } from "next/server";

import { getActorMemberId, handleRoute, parseBody } from "@/utils/api/server";
import { markSentSchema } from "@/backend/schemas";
import { markSent } from "@/backend/services/queue";
import { PROSPECTORS } from "@/lib/auth/access";

// "Marcar como enviado": writes the approach's next touch, sent today (409 if it isn't the next step).
export async function POST(request: NextRequest) {
  return handleRoute(request, PROSPECTORS, async () => {
    const input = await parseBody(request, markSentSchema);
    return markSent(input, { memberId: await getActorMemberId(request) });
  }, 201);
}
