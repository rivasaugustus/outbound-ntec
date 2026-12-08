import { NextRequest } from "next/server";

import { getActorMemberId, handleRoute } from "@/utils/api/server";
import { idSchema } from "@/backend/schemas";
import { undoTouch } from "@/backend/services/queue";
import { PROSPECTORS } from "@/lib/auth/access";

type Ctx = { params: Promise<{ id: string }> };

// "Desfazer" a send: only today's, the contact's latest touch.
export async function DELETE(request: NextRequest, { params }: Ctx) {
  return handleRoute(request, PROSPECTORS, async () => undoTouch(idSchema.parse((await params).id), { memberId: await getActorMemberId(request) }));
}
