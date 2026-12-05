import { NextRequest } from "next/server";

import { getActorAccess, handleRoute } from "@/utils/api/server";
import { hasAnyRole, LEADERSHIP } from "@/lib/auth/access";
import { getHome } from "@/backend/services/metrics";

// Início (A5b): the caller's header numbers (team, own, and leadership's when they lead).
export async function GET(request: NextRequest) {
  return handleRoute(request, undefined, async () => {
    const access = await getActorAccess(request);
    return getHome({ memberId: access.memberId, leader: hasAnyRole(access, LEADERSHIP), cycleId: access.cycleId });
  });
}
