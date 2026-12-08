import { NextRequest } from "next/server";

import { getActorMemberId, handleRoute, parseBody } from "@/utils/api/server";
import { idSchema, updateFollowUpSchema } from "@/backend/schemas";
import { deleteFollowUp, updateFollowUp } from "@/backend/services/conversations";
import { PROSPECTORS } from "@/lib/auth/access";

type Ctx = { params: Promise<{ id: string }> };

// Edit or tick a follow-up done.
export async function PATCH(request: NextRequest, { params }: Ctx) {
  return handleRoute(request, PROSPECTORS, async () => {
    const id = idSchema.parse((await params).id);
    return updateFollowUp(id, await parseBody(request, updateFollowUpSchema), { memberId: await getActorMemberId(request) });
  });
}

export async function DELETE(request: NextRequest, { params }: Ctx) {
  return handleRoute(request, PROSPECTORS, async () => deleteFollowUp(idSchema.parse((await params).id), { memberId: await getActorMemberId(request) }));
}
