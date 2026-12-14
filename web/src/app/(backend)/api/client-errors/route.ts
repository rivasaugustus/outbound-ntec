import { NextRequest } from "next/server";

import { getActorMemberId, handleRoute, parseBody } from "@/utils/api/server";
import { clientErrorSchema } from "@/backend/schemas";
import { logClientError } from "@/backend/services/client-errors";

// Error reports from the browser (error boundaries, window.onerror). Any logged-in user.
export async function POST(request: NextRequest) {
  return handleRoute(request, undefined, async () => {
    const input = await parseBody(request, clientErrorSchema);
    return logClientError(input, { memberId: await getActorMemberId(request), userAgent: request.headers.get("user-agent") });
  });
}
