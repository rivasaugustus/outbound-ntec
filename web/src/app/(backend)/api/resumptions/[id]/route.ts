import { NextRequest } from "next/server";

import { getActorMemberId, handleRoute, parseBody } from "@/utils/api/server";
import { idSchema, resumptionActionSchema } from "@/backend/schemas";
import { actOnResumption } from "@/backend/services/resumptions";
import { PROSPECTORS } from "@/lib/auth/access";

type Ctx = { params: Promise<{ id: string }> };

// Retomada actions: { action: "reschedule", resumeOn } | { action: "restart" } | { action: "close" }.
export async function PATCH(request: NextRequest, { params }: Ctx) {
  return handleRoute(request, PROSPECTORS, async () => {
    const id = idSchema.parse((await params).id);
    return actOnResumption(id, await parseBody(request, resumptionActionSchema), { memberId: await getActorMemberId(request) });
  });
}
