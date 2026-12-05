import { NextRequest } from "next/server";

import { getActorMemberId, handleRoute } from "@/utils/api/server";
import { listConversations } from "@/backend/services/conversations";
import { PROSPECTORS } from "@/lib/auth/access";

// Conversas: the caller's approaches with a positive reply, with the next follow-up.
export async function GET(request: NextRequest) {
  return handleRoute(request, PROSPECTORS, async () => listConversations(await getActorMemberId(request)));
}
