import { NextRequest } from "next/server";

import { handleRoute } from "@/utils/api/server";
import { atSyncStatus, reconcileAts } from "@/backend/services/pipedrive";
import { LEADERSHIP } from "@/lib/auth/access";

export const maxDuration = 300;

// ATs from Pipedrive (plan 003), leadership: GET the sync status (on/off, last webhook and run,
// cards pending, with errors or warnings); POST "Rodar agora" = the cron's reconciliation, up to 60
// cards. Read-only towards Pipedrive and idempotent.
export async function GET(request: NextRequest) {
  return handleRoute(request, LEADERSHIP, async () => atSyncStatus());
}

export async function POST(request: NextRequest) {
  return handleRoute(request, LEADERSHIP, async () => reconcileAts("manual"));
}
