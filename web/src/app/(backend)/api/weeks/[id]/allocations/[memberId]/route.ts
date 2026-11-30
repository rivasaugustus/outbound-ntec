import { NextRequest } from "next/server";

import { handleRoute, parseBody } from "@/utils/api/server";
import { CONFIGURATORS } from "@/lib/auth/access";
import { idSchema, setAllocationSchema } from "@/backend/schemas";
import { removeAllocation, setAllocation } from "@/backend/services/allocations";

type Ctx = { params: Promise<{ id: string; memberId: string }> };

const ids = async (params: Ctx["params"]) => {
  const p = await params;
  return { weekId: idSchema.parse(p.id), memberId: idSchema.parse(p.memberId) };
};

export async function PUT(request: NextRequest, { params }: Ctx) {
  return handleRoute(request, CONFIGURATORS, async () => {
    const { weekId, memberId } = await ids(params);
    return setAllocation(weekId, memberId, await parseBody(request, setAllocationSchema));
  });
}

export async function DELETE(request: NextRequest, { params }: Ctx) {
  return handleRoute(request, CONFIGURATORS, async () => {
    const { weekId, memberId } = await ids(params);
    return removeAllocation(weekId, memberId);
  });
}
