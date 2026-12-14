import { NextRequest } from "next/server";

import { getActorMemberId, handleRoute, parseBody } from "@/utils/api/server";
import { idSchema, markAtExternalSchema } from "@/backend/schemas";
import { markAtExternal } from "@/backend/services/ats";
import { LEADERSHIP } from "@/lib/auth/access";

type Ctx = { params: Promise<{ id: string }> };

// "Indicação" / "Marcada por e-mail" (B16a): the AT leaves the queue without an approach.
export async function POST(request: NextRequest, { params }: Ctx) {
  return handleRoute(request, LEADERSHIP, async () => {
    const id = idSchema.parse((await params).id);
    const { source } = await parseBody(request, markAtExternalSchema);
    return markAtExternal(id, source, await getActorMemberId(request));
  });
}
