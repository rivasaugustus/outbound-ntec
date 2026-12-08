import { NextRequest } from "next/server";

import { handleRoute } from "@/utils/api/server";
import { LEADERSHIP } from "@/lib/auth/access";
import { competitionQuery } from "@/backend/schemas";
import { getCompetition } from "@/backend/services/metrics";

export const maxDuration = 60; // one Hunter da Semana computation per week of the cycle

// Competição (A5c): each week's Hunter da Semana ranking and the cycle sum. Leadership only (hunters don't see it).
export async function GET(request: NextRequest) {
  return handleRoute(request, LEADERSHIP, async () => getCompetition(competitionQuery.parse(Object.fromEntries(request.nextUrl.searchParams))));
}
