import { NextRequest } from "next/server";

import { handleRoute, parseBody } from "@/utils/api/server";
import { idSchema, setAtHunterSchema } from "@/backend/schemas";
import { setAtHunter } from "@/backend/services/ats";
import { LEADERSHIP } from "@/lib/auth/access";

type Ctx = { params: Promise<{ id: string }> };

// "Definir hunter" for a queued AT whose login the skill sent matched no one.
export async function PATCH(request: NextRequest, { params }: Ctx) {
  return handleRoute(request, LEADERSHIP, async () => {
    const id = idSchema.parse((await params).id);
    const { memberId } = await parseBody(request, setAtHunterSchema);
    return setAtHunter(id, memberId);
  });
}
