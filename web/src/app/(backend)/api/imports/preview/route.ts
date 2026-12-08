import { NextRequest } from "next/server";

import { ApiError, getActorAccess, handleRoute, parseBody } from "@/utils/api/server";
import { PROSPECTORS } from "@/lib/auth/access";
import { previewImportSchema } from "@/backend/schemas";
import { previewImport } from "@/backend/services/imports";

// "Ler conexões": parses the pasted LinkedIn page and returns the preview rows. Saves nothing.
export async function POST(request: NextRequest) {
  return handleRoute(request, PROSPECTORS, async () => {
    const { text, fromDate } = await parseBody(request, previewImportSchema);
    const { memberId, cycleId } = await getActorAccess(request);
    if (!memberId) throw new ApiError(400, "Seu usuário não tem cadastro de pessoa: peça ao GC");
    return previewImport(text, fromDate ?? null, memberId, cycleId);
  });
}
