import { NextRequest, NextResponse } from "next/server";

import { checkBasic, refusal } from "@/utils/api/server/publicSecrets";
import { receiveWebhook } from "@/backend/services/pipedrive";

// Pipedrive webhook (deal and activity changes), Basic auth PIPEDRIVE_WEBHOOK_USER/PASSWORD. Public and
// outside handleRoute: Pipedrive calls it. Always 200 once authenticated, even when processing
// fails (the error goes to pipedrive_webhook_log and the daily sync recovers): Pipedrive turns off
// webhooks that fail repeatedly.
export async function POST(request: NextRequest) {
  const check = checkBasic(request, "PIPEDRIVE_WEBHOOK_USER", "PIPEDRIVE_WEBHOOK_PASSWORD");
  if (check !== "ok") return refusal(check, "PIPEDRIVE_WEBHOOK_USER e PIPEDRIVE_WEBHOOK_PASSWORD");
  let body: unknown = null;
  try { body = await request.json(); } catch { return NextResponse.json({ ok: false, erro: "Corpo JSON inválido." }); }
  try {
    return NextResponse.json(await receiveWebhook(body));
  } catch (e) {
    console.error("[api/public/pipedrive/webhook]", e);
    return NextResponse.json({ ok: false });
  }
}
