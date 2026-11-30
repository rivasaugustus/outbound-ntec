import { NextRequest } from "next/server";

import { getActorAccess, handleRoute, parseBody } from "@/utils/api/server";
import { PROSPECTORS } from "@/lib/auth/access";
import { commitImportSchema } from "@/backend/schemas";
import { commitImport } from "@/backend/services/imports";

// "Importar N novos contatos" (hunters/ingressantes). Partial success: skipped rows come back with a reason.
export async function POST(request: NextRequest) {
  return handleRoute(request, PROSPECTORS, async () => {
    const input = await parseBody(request, commitImportSchema);
    const access = await getActorAccess(request);
    return commitImport(input, access.memberId, access.cycleId);
  }, 201);
}
