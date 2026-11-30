import { NextRequest } from "next/server";

import { handleRoute, parseBody } from "@/utils/api/server";
import { LEADERSHIP, PEOPLE_ADMINS } from "@/lib/auth/access";
import { createMemberSchema } from "@/backend/schemas";
import { createMember, listMembers } from "@/backend/services/members";
import { z } from "zod";

const cycleIdQuery = z.string().uuid().optional();

// Read: leadership (B4). Write: GC (B1). The person can be added before their first login.
export async function GET(request: NextRequest) {
  return handleRoute(request, LEADERSHIP, () =>
    listMembers(cycleIdQuery.parse(request.nextUrl.searchParams.get("cycleId") ?? undefined))
  );
}

export async function POST(request: NextRequest) {
  return handleRoute(request, PEOPLE_ADMINS, async () => createMember(await parseBody(request, createMemberSchema)), 201);
}
