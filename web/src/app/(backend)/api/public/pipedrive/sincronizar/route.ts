import { NextRequest, NextResponse } from "next/server";

import { checkBearer, refusal } from "@/utils/api/server/publicSecrets";
import { purgeWebhookLog, syncAllAts } from "@/backend/services/pipedrive";

export const maxDuration = 300;

// Daily Vercel cron (vercel.json), Bearer CRON_SECRET (Vercel sends it by itself). Brings every AT
// that can still change up to date with its card and purges webhook payloads older than 90 days.
export async function GET(request: NextRequest) {
  const check = checkBearer(request, "CRON_SECRET");
  if (check !== "ok") return refusal(check, "CRON_SECRET");
  try {
    const results = await syncAllAts();
    const purged = await purgeWebhookLog();
    const failed = results.filter((r) => r.error);
    return NextResponse.json({
      ok: true, ats: results.length, events: results.reduce((n, r) => n + r.written.length, 0), purged,
      errors: failed.map((r) => ({ card: r.deal, erro: r.error })),
    });
  } catch (e) {
    console.error("[api/public/pipedrive/sincronizar]", e);
    return NextResponse.json({ ok: false, erro: (e as Error).message }, { status: 500 });
  }
}
