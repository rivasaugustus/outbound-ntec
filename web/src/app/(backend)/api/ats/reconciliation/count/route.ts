import { NextRequest } from "next/server";

import { handleRoute } from "@/utils/api/server";
import { countReconciliation } from "@/backend/services/ats";
import { LEADERSHIP } from "@/lib/auth/access";

// Size of the reconciliation queue, for the sidebar badge (B5b).
export async function GET(request: NextRequest) {
  return handleRoute(request, LEADERSHIP, async () => countReconciliation());
}
