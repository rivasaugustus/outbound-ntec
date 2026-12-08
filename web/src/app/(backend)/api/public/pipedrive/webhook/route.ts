import { NextRequest, NextResponse, after } from "next/server";

import { checkBasic, refusal } from "@/utils/api/server/publicSecrets";
import { receiveWebhook } from "@/backend/services/pipedrive";

export const maxDuration = 60;

// Pipedrive webhook (deal, activity and note changes), Basic auth PIPEDRIVE_WEBHOOK_USER/PASSWORD.
// Public and outside handleRoute: Pipedrive calls it. Answers 200 right after authenticating and does
// the work after the response (`after`): Pipedrive gives up after 10 s and bans a webhook that fails
// 10 times in a row. The payload is logged in pipedrive_webhook_log with the outcome; a delivery
// lost or failed is recovered by the daily cron. Duplicates are harmless (processDeal is idempotent).
export async function POST(request: NextRequest) {
  const check = checkBasic(request, "PIPEDRIVE_WEBHOOK_USER", "PIPEDRIVE_WEBHOOK_PASSWORD");
  if (check !== "ok") return refusal(check, "PIPEDRIVE_WEBHOOK_USER e PIPEDRIVE_WEBHOOK_PASSWORD");
  let body: unknown = null;
  try { body = await request.json(); } catch { return NextResponse.json({ ok: false, erro: "Corpo JSON inválido." }); }
  after(async () => {
    try { await receiveWebhook(body); } catch (e) { console.error("[api/public/pipedrive/webhook]", e); }
  });
  return NextResponse.json({ ok: true, recebido: true });
}
