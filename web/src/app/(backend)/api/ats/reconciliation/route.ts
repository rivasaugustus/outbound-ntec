import { NextRequest } from "next/server";

import { handleRoute } from "@/utils/api/server";
import { listReconciliation } from "@/backend/services/ats";
import { LEADERSHIP } from "@/lib/auth/access";

// Reconciliation queue with suggestions (prototype 5.9).
export async function GET(request: NextRequest) {
  return handleRoute(request, LEADERSHIP, async () => listReconciliation());
}
