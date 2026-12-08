import { NextRequest } from "next/server";

import { getActorMemberId, handleRoute, parseBody } from "@/utils/api/server";
import { updateMyGenderSchema } from "@/backend/schemas";
import { setMyGender } from "@/backend/services/members";

// Anyone logged in picks "consultor" or "consultora" for their own messages (account menu).
// The member comes from the session, never from the body.
export async function PATCH(request: NextRequest) {
  return handleRoute(request, undefined, async () => {
    const { gender } = await parseBody(request, updateMyGenderSchema);
    return setMyGender(await getActorMemberId(request), gender);
  });
}
