import { NextRequest } from "next/server";

import { getActorAccess, handleRoute, parseBody } from "@/utils/api/server";
import { hasAnyRole, LEADERSHIP } from "@/lib/auth/access";
import { moveProspectionsSchema } from "@/backend/schemas";
import { moveProspections } from "@/backend/services/companies";

// Move prospections to the week they belong to: whoever prospected them, or leadership (checked in the service).
export async function PATCH(request: NextRequest) {
  return handleRoute(request, undefined, async () => {
    const input = await parseBody(request, moveProspectionsSchema);
    const access = await getActorAccess(request);
    return moveProspections(input, { memberId: access.memberId, leader: hasAnyRole(access, LEADERSHIP) });
  });
}
