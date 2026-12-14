import { NextRequest } from "next/server";

import { handleRoute } from "@/utils/api/server";
import { importCards, syncCards } from "@/backend/services/pipedrive";
import { LEADERSHIP } from "@/lib/auth/access";

export const maxDuration = 300;

// "Sincronizar agora" (leadership): imports the new outbound cards as ATs, then copies the changed
// cards for the dashboards, at most 100 per call; `remaining` says how many are left for another call.
export async function POST(request: NextRequest) {
  return handleRoute(request, LEADERSHIP, async () => {
    // an import failure (Pipedrive 429, config) doesn't stop the card copy
    let atsCreated: number | null = null;
    try { atsCreated = (await importCards()).created.length; } catch (e) { console.error("[api/pipedrive/sync] import", e); }
    const cards = await syncCards({ limit: 100 });
    return { ...cards, atsCreated };
  });
}
