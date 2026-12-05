import { NextRequest } from "next/server";

import { handleRoute } from "@/utils/api/server";
import { LEADERSHIP } from "@/lib/auth/access";
import { weekPanelQuery } from "@/backend/schemas";
import { getWeekPanel } from "@/backend/services/metrics";

// Painel semanal (A5a): the 12 approved questions (context.md §16) for one week. Leadership only.
export async function GET(request: NextRequest) {
  return handleRoute(request, LEADERSHIP, async () => getWeekPanel(weekPanelQuery.parse(Object.fromEntries(request.nextUrl.searchParams))));
}
