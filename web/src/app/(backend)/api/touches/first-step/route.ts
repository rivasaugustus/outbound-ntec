import { NextRequest } from "next/server";

import { getActorMemberId, handleRoute, parseBody } from "@/utils/api/server";
import { bulkFirstTouchSchema } from "@/backend/schemas";
import { markFirstTouchSent } from "@/backend/services/queue";
import { PROSPECTORS } from "@/lib/auth/access";

// Bulk "Marcar LinkedIn 1 como enviado hoje" (Contatos): approaches not on the first step are skipped.
export async function POST(request: NextRequest) {
  return handleRoute(request, PROSPECTORS, async () => {
    const { approachIds } = await parseBody(request, bulkFirstTouchSchema);
    return markFirstTouchSent(approachIds, { memberId: await getActorMemberId(request) });
  });
}
