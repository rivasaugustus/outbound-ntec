import { NextRequest } from "next/server";

import { getActorAccess, handleRoute } from "@/utils/api/server";
import { CONFIGURATORS } from "@/lib/auth/access";
import { idSchema } from "@/backend/schemas";
import { closeCompetitionWeek, reopenCompetitionWeek } from "@/backend/services/metrics";

type Ctx = { params: Promise<{ weekId: string }> };

// Competição (A5e, user decision 2026-12-06): the LO closes a week after its Sunday (frozen
// ranking, weights of that moment) and can reopen it while the cycle is open. Both go to audit_log.
export const maxDuration = 60;

export async function POST(request: NextRequest, { params }: Ctx) {
  return handleRoute(request, CONFIGURATORS, async () => {
    const weekId = idSchema.parse((await params).weekId);
    return closeCompetitionWeek(weekId, (await getActorAccess(request)).memberId ?? null);
  });
}

export async function DELETE(request: NextRequest, { params }: Ctx) {
  return handleRoute(request, CONFIGURATORS, async () => {
    const weekId = idSchema.parse((await params).weekId);
    return reopenCompetitionWeek(weekId, (await getActorAccess(request)).memberId ?? null);
  });
}
