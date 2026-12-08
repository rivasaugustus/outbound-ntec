import { NextRequest } from "next/server";

import { ApiError, getActorAccess, handleRoute, parseBody } from "@/utils/api/server";
import { hasAnyRole, LEADERSHIP, PROSPECTORS } from "@/lib/auth/access";
import { listCompaniesQuery, registerCompaniesSchema } from "@/backend/schemas";
import { listProspections, registerCompanies } from "@/backend/services/companies";

// GET: your prospections (leadership may pass ?memberId=). POST: register a batch (hunters/ingressantes).
export async function GET(request: NextRequest) {
  return handleRoute(request, undefined, async () => {
    const q = listCompaniesQuery.parse(Object.fromEntries(request.nextUrl.searchParams));
    const access = await getActorAccess(request);
    if (q.memberId && q.memberId !== access.memberId && !hasAnyRole(access, LEADERSHIP)) throw new ApiError(403, "Só a liderança vê as empresas de outro hunter (B4)");
    if (!access.memberId && !q.memberId) return [];
    return listProspections(q, access.memberId ?? q.memberId!);
  });
}

export async function POST(request: NextRequest) {
  return handleRoute(request, PROSPECTORS, async () => {
    const input = await parseBody(request, registerCompaniesSchema);
    const access = await getActorAccess(request);
    return registerCompanies(input, access.memberId, access.cycleId);
  }, 201);
}
