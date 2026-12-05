import { NextRequest } from "next/server";
import { getActorAccess } from "@/utils/api/server";
import { hasAnyRole, LEADERSHIP } from "@/lib/auth/access";
import type { AtActor } from "@/backend/services/ats";

export async function atActorOf(request: NextRequest): Promise<AtActor> {
  const access = await getActorAccess(request);
  return { memberId: access.memberId, leader: hasAnyRole(access, LEADERSHIP) };
}
