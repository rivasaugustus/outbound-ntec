import { NextRequest } from "next/server";

import { getActorMemberId, handleRoute, parseBody } from "@/utils/api/server";
import { idSchema, reconcileAtSchema } from "@/backend/schemas";
import { reconcileAt } from "@/backend/services/ats";
import { LEADERSHIP } from "@/lib/auth/access";

type Ctx = { params: Promise<{ id: string }> };

// "Vincular a esta abordagem" (reconciliation, B16).
export async function POST(request: NextRequest, { params }: Ctx) {
  return handleRoute(request, LEADERSHIP, async () => {
    const id = idSchema.parse((await params).id);
    const { approachId } = await parseBody(request, reconcileAtSchema);
    return reconcileAt(id, approachId, await getActorMemberId(request));
  });
}
