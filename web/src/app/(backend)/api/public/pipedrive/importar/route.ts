import { NextRequest, NextResponse } from "next/server";

import { checkBearer, refusal } from "@/utils/api/server/publicSecrets";
import { importCards, syncAllAts } from "@/backend/services/pipedrive";

export const maxDuration = 300;

// Every 15 min (GitHub Actions, .github/workflows/pipedrive-import.yml; the Vercel Hobby plan only
// runs a daily cron), Bearer CRON_SECRET: new outbound cards → ATs, then the status of the scheduled ATs
// whose meeting is due (the webhook and the daily cron cover the rest). The daily cron (/sincronizar) still copies the cards and purges the webhook log.
export async function GET(request: NextRequest) {
  const check = checkBearer(request, "CRON_SECRET");
  if (check !== "ok") return refusal(check, "CRON_SECRET");
  try {
    const imported = await importCards();
    const ats = await syncAllAts(new Date(), 150, { dueOnly: true });
    const failed = ats.filter((r) => r.error);
    return NextResponse.json({
      ok: true, criadas: imported.created.length, aguardando: imported.waiting, erros: imported.errors, cnPreenchidos: imported.cnPreenchidos ?? 0,
      ats: ats.length, eventos: ats.reduce((n, r) => n + r.written.length, 0), errosAts: failed.map((r) => ({ card: r.deal, erro: r.error })),
    });
  } catch (e) {
    console.error("[api/public/pipedrive/importar]", e);
    return NextResponse.json({ ok: false, erro: (e as Error).message }, { status: 500 });
  }
}
