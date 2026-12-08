import { NextRequest, NextResponse } from "next/server";

import { checkBearer, refusal } from "@/utils/api/server/publicSecrets";
import { purgeWebhookLog, reconcileAts, syncAllAts, syncCards, type MirrorResult, type ReconcileResult } from "@/backend/services/pipedrive";

export const maxDuration = 300;

// Daily Vercel cron (vercel.json), Bearer CRON_SECRET (Vercel sends it by itself). Brings every AT
// that can still change up to date with its card, registers the outbound NTec ATs the webhook missed
// and the cards still pending (plan 003, up to 60), copies the changed cards for the dashboards (at
// most 150; the rest waits for "Sincronizar agora" or the next run) and purges webhook payloads
// older than 90 days. A failure in the copy doesn't lose the AT sync above.
export async function GET(request: NextRequest) {
  const check = checkBearer(request, "CRON_SECRET");
  if (check !== "ok") return refusal(check, "CRON_SECRET");
  try {
    const results = await syncAllAts();
    let novas: ReconcileResult | { erro: string };
    try { novas = await reconcileAts("cron"); } catch (e) {
      console.error("[api/public/pipedrive/sincronizar] new ATs", e);
      novas = { erro: (e as Error).message };
    }
    let cards: MirrorResult | { erro: string };
    try { cards = await syncCards({ limit: 150 }); } catch (e) {
      console.error("[api/public/pipedrive/sincronizar] card copy", e);
      cards = { erro: (e as Error).message };
    }
    const purged = await purgeWebhookLog();
    const failed = results.filter((r) => r.error);
    return NextResponse.json({
      ok: true, ats: results.length, events: results.reduce((n, r) => n + r.written.length, 0), purged,
      errors: failed.map((r) => ({ card: r.deal, erro: r.error })), novas, cards,
    });
  } catch (e) {
    console.error("[api/public/pipedrive/sincronizar]", e);
    return NextResponse.json({ ok: false, erro: (e as Error).message }, { status: 500 });
  }
}
