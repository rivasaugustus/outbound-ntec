import { NextRequest } from "next/server";

import { handleRoute } from "@/utils/api/server";
import { syncCards } from "@/backend/services/pipedrive";
import { LEADERSHIP } from "@/lib/auth/access";

export const maxDuration = 300;

// "Sincronizar agora" (leadership): copies the changed cards for the dashboards, at most 100 per call;
// `remaining` says how many are left for another call.
export async function POST(request: NextRequest) {
  return handleRoute(request, LEADERSHIP, async () => syncCards({ limit: 100 }));
}
