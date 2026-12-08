import { NextRequest } from "next/server";

import { handleRoute } from "@/utils/api/server";
import { ApiError } from "@/utils/api/server/apiError";
import { processDeal } from "@/backend/services/pipedrive";
import { LEADERSHIP } from "@/lib/auth/access";

export const maxDuration = 60;

// "Reprocessar card" (leadership, plan 003): runs processDeal on one card, the same function the
// webhook and the cron call. Idempotent; never writes to Pipedrive. Answer: the card's state and reason.
export async function POST(request: NextRequest, { params }: { params: Promise<{ dealId: string }> }) {
  return handleRoute(request, LEADERSHIP, async () => {
    const { dealId } = await params;
    const id = Number(dealId);
    if (!/^\d+$/.test(dealId) || !Number.isSafeInteger(id) || id <= 0) throw new ApiError(400, "Número do card inválido");
    return processDeal(id, "PIPEDRIVE_SYNC");
  });
}
