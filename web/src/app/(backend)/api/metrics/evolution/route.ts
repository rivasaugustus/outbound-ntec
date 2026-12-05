import { NextRequest } from "next/server";

import { handleRoute } from "@/utils/api/server";
import { LEADERSHIP } from "@/lib/auth/access";
import { evolutionQuery } from "@/backend/schemas";
import { getEvolution } from "@/backend/services/metrics";

// Evolução (A5b): weekly series of the cycle, team and per hunter. Leadership only.
export async function GET(request: NextRequest) {
  return handleRoute(request, LEADERSHIP, async () => getEvolution(evolutionQuery.parse(Object.fromEntries(request.nextUrl.searchParams))));
}
