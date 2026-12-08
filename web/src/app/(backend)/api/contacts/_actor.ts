import { NextRequest } from "next/server";
import { getActorAccess } from "@/utils/api/server";
import { hasAnyRole, LEADERSHIP } from "@/lib/auth/access";
import type { Actor } from "@/backend/services/contacts";

export async function actorOf(request: NextRequest): Promise<Actor> {
  const access = await getActorAccess(request);
  return { memberId: access.memberId, cycleId: access.cycleId, leader: hasAnyRole(access, LEADERSHIP) };
}
