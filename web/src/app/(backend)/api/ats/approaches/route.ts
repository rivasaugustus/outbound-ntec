import { NextRequest } from "next/server";

import { handleRoute } from "@/utils/api/server";
import { approachSearchQuery } from "@/backend/schemas";
import { searchApproaches } from "@/backend/services/ats";
import { LEADERSHIP } from "@/lib/auth/access";

// "Escolher outra": approaches by contact or company name, for reconciliation.
export async function GET(request: NextRequest) {
  return handleRoute(request, LEADERSHIP, async () => searchApproaches(approachSearchQuery.parse(Object.fromEntries(request.nextUrl.searchParams)).q));
}
