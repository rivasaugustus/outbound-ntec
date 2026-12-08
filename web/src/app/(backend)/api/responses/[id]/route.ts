import { NextRequest } from "next/server";

import { getActorMemberId, handleRoute } from "@/utils/api/server";
import { idSchema } from "@/backend/schemas";
import { undoResponse } from "@/backend/services/responses";
import { PROSPECTORS } from "@/lib/auth/access";

type Ctx = { params: Promise<{ id: string }> };

// "Desfazer" a reply: same day, nothing happened since.
export async function DELETE(request: NextRequest, { params }: Ctx) {
  return handleRoute(request, PROSPECTORS, async () => undoResponse(idSchema.parse((await params).id), { memberId: await getActorMemberId(request) }));
}
