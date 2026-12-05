import { NextRequest } from "next/server";

import { handleRoute } from "@/utils/api/server";
import { LEADERSHIP } from "@/lib/auth/access";
import { hunterWeekQuery } from "@/backend/schemas";
import { getHunterWeek } from "@/backend/services/metrics";

// Hunter da Semana: M, C, R, no-shows, A, P, Pontos, F and Nota per hunter, ranked. Leadership only.
export async function GET(request: NextRequest) {
  return handleRoute(request, LEADERSHIP, async () => getHunterWeek(hunterWeekQuery.parse(Object.fromEntries(request.nextUrl.searchParams)).date));
}
