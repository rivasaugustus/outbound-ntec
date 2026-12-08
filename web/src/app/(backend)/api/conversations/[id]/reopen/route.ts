import { NextRequest } from "next/server";

import { getActorMemberId, handleRoute } from "@/utils/api/server";
import { idSchema } from "@/backend/schemas";
import { reopenConversation } from "@/backend/services/conversations";
import { PROSPECTORS } from "@/lib/auth/access";

type Ctx = { params: Promise<{ id: string }> };

// "Desfazer" "Encerrar conversa" (same day).
export async function POST(request: NextRequest, { params }: Ctx) {
  return handleRoute(request, PROSPECTORS, async () => reopenConversation(idSchema.parse((await params).id), { memberId: await getActorMemberId(request) }));
}
