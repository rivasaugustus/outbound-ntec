import { NextRequest } from "next/server";

import { handleRoute, parseBody } from "@/utils/api/server";
import { approachIdsSchema } from "@/backend/schemas";
import { discardContacts } from "@/backend/services/contacts";
import { actorOf } from "../_actor";

export async function POST(request: NextRequest) {
  return handleRoute(request, undefined, async () => {
    const { approachIds } = await parseBody(request, approachIdsSchema);
    return discardContacts(approachIds, await actorOf(request));
  });
}
