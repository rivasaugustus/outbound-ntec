import { NextRequest } from "next/server";

import { getActorMemberId, handleRoute, parseBody } from "@/utils/api/server";
import { CONFIGURATORS, LEADERSHIP } from "@/lib/auth/access";
import { createCompanyBlockSchema } from "@/backend/schemas";
import { createCompanyBlock, listCompanyBlocks } from "@/backend/services/company-blocks";

// Read: leadership (manual + automatic blocks). Write: LO (B3).
export async function GET(request: NextRequest) {
  return handleRoute(request, LEADERSHIP, () => listCompanyBlocks());
}

export async function POST(request: NextRequest) {
  return handleRoute(request, CONFIGURATORS, async () => {
    const input = await parseBody(request, createCompanyBlockSchema);
    return createCompanyBlock(input, await getActorMemberId(request));
  }, 201);
}
