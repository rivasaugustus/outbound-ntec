import { NextRequest } from "next/server";

import { getActorAccess, handleRoute, parseBody } from "@/utils/api/server";
import { hasAnyRole, LEADERSHIP } from "@/lib/auth/access";
import { idSchema, updateCompanySchema } from "@/backend/schemas";
import { updateCompany } from "@/backend/services/companies";

// Edit a company: whoever prospected it, or leadership (checked in the service).
export async function PATCH(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  return handleRoute(request, undefined, async () => {
    const id = idSchema.parse((await params).id);
    const data = await parseBody(request, updateCompanySchema);
    const access = await getActorAccess(request);
    return updateCompany(id, data, { memberId: access.memberId, leader: hasAnyRole(access, LEADERSHIP) });
  });
}
