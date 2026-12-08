import { NextRequest } from "next/server";

import { getActorMemberId, handleRoute } from "@/utils/api/server";
import { queueQuery } from "@/backend/schemas";
import { getQueue } from "@/backend/services/queue";
import { PROSPECTORS } from "@/lib/auth/access";

// Envios de hoje: the caller's queue (today), a past day's history or a future day's forecast.
export async function GET(request: NextRequest) {
  return handleRoute(request, PROSPECTORS, async () => {
    const { date } = queueQuery.parse(Object.fromEntries(request.nextUrl.searchParams));
    return getQueue(await getActorMemberId(request), date);
  });
}
