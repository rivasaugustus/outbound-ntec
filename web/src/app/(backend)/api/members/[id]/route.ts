import { NextRequest } from "next/server";

import { getActorMemberId, handleRoute, parseBody } from "@/utils/api/server";
import { PEOPLE_ADMINS } from "@/lib/auth/access";
import { idSchema, updateMemberSchema } from "@/backend/schemas";
import { updateMember } from "@/backend/services/members";

// No DELETE: people are deactivated (`active: false`), never deleted (B1).
export async function PATCH(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  return handleRoute(request, PEOPLE_ADMINS, async () => {
    const id = idSchema.parse((await params).id);
    const data = await parseBody(request, updateMemberSchema);
    return updateMember(id, data, await getActorMemberId(request));
  });
}
