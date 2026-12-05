import { NextRequest } from "next/server";

import { getActorMemberId, handleRoute } from "@/utils/api/server";
import { idSchema } from "@/backend/schemas";
import { closeConversation } from "@/backend/services/conversations";
import { PROSPECTORS } from "@/lib/auth/access";

type Ctx = { params: Promise<{ id: string }> };

// "Encerrar conversa" (id = the approach): DONE, CONVERSATION_CLOSED.
export async function POST(request: NextRequest, { params }: Ctx) {
  return handleRoute(request, PROSPECTORS, async () => closeConversation(idSchema.parse((await params).id), { memberId: await getActorMemberId(request) }));
}
