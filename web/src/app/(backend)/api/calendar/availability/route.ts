import { NextRequest } from "next/server";
import { z } from "zod";

import { ApiError, getActorAccess, handleRoute } from "@/utils/api/server";
import { hasAnyRole, LEADERSHIP, PROSPECTORS } from "@/lib/auth/access";
import { getAvailability } from "@/backend/services/calendar";

export const maxDuration = 30; // one Google free/busy call per person (hunter + the cycle's CNs)

const query = z.object({ memberId: z.string().uuid().optional() });
/** Any role in the cycle (or admin): someone still waiting for a role must not see the CNs' agendas. */
const APP_ROLES = [...PROSPECTORS, ...LEADERSHIP];

// A6: your available AT times (hunter + at least 1 CN free). Leadership may pass ?memberId= for a hunter.
export async function GET(request: NextRequest) {
  return handleRoute(request, APP_ROLES, async () => {
    const q = query.parse(Object.fromEntries(request.nextUrl.searchParams));
    const access = await getActorAccess(request);
    if (q.memberId && q.memberId !== access.memberId && !hasAnyRole(access, LEADERSHIP)) throw new ApiError(403, "Só a liderança vê a agenda de outro hunter");
    const memberId = q.memberId ?? access.memberId;
    if (!memberId) throw new ApiError(400, "Informe memberId");
    return getAvailability(memberId);
  });
}
