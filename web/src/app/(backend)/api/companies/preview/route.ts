import { NextRequest } from "next/server";

import { ApiError, getActorAccess, handleRoute, parseBody } from "@/utils/api/server";
import { PROSPECTORS } from "@/lib/auth/access";
import { previewCompaniesSchema } from "@/backend/schemas";
import { previewCompanies } from "@/backend/services/companies";

// What happens to each pasted name (new / similar / free / mine / blocked). Saves nothing.
export async function POST(request: NextRequest) {
  return handleRoute(request, PROSPECTORS, async () => {
    const { text } = await parseBody(request, previewCompaniesSchema);
    const { memberId } = await getActorAccess(request);
    if (!memberId) throw new ApiError(400, "Seu usuário não tem cadastro de pessoa: peça ao GC");
    return previewCompanies(text, memberId);
  });
}
