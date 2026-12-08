import { NextRequest } from "next/server";

import { handleRoute } from "@/utils/api/server";
import { templateHistoryQuery } from "@/backend/schemas";
import { templateHistory } from "@/backend/services/message-templates";

// "Histórico de versões" of one combination (step + sector/persona/variant).
export async function GET(request: NextRequest) {
  return handleRoute(request, undefined, () => templateHistory(templateHistoryQuery.parse(Object.fromEntries(request.nextUrl.searchParams))));
}
