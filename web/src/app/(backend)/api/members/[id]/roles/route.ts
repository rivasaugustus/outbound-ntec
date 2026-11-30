import { NextRequest } from "next/server";

import { getActorMemberId, handleRoute, parseBody } from "@/utils/api/server";
import { PEOPLE_ADMINS } from "@/lib/auth/access";
import { idSchema, setRolesSchema } from "@/backend/schemas";
import { setRoles } from "@/backend/services/members";

// Replaces the person's roles in a cycle (default: the active one). Empty list = out of the cycle.
export async function PUT(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  return handleRoute(request, PEOPLE_ADMINS, async () => {
    const id = idSchema.parse((await params).id);
    const { roles, cycleId } = await parseBody(request, setRolesSchema);
    return setRoles(id, roles, cycleId, await getActorMemberId(request));
  });
}
