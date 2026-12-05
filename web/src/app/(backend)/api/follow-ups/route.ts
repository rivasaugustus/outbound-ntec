import { NextRequest } from "next/server";

import { getActorMemberId, handleRoute, parseBody } from "@/utils/api/server";
import { createFollowUpSchema, followUpsQuery } from "@/backend/schemas";
import { createFollowUp, listFollowUps } from "@/backend/services/conversations";
import { PROSPECTORS } from "@/lib/auth/access";

// Open follow-ups of the caller's conversations; ?approachId= lists every task of one approach.
export async function GET(request: NextRequest) {
  return handleRoute(request, PROSPECTORS, async () => {
    const { approachId } = followUpsQuery.parse(Object.fromEntries(request.nextUrl.searchParams));
    return listFollowUps({ memberId: await getActorMemberId(request) }, approachId);
  });
}

export async function POST(request: NextRequest) {
  return handleRoute(request, PROSPECTORS, async () => {
    const input = await parseBody(request, createFollowUpSchema);
    return createFollowUp(input, { memberId: await getActorMemberId(request) });
  }, 201);
}
