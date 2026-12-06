import { NextRequest, NextResponse } from "next/server";

import { handleRoute, zodErrorHandler } from "@/utils/api/server";
import { checkQueryToken, refusal } from "@/utils/api/server/publicSecrets";
import { LEADERSHIP } from "@/lib/auth/access";

// CSV exports (backup, B25): `?token=` SHEET_EXPORT_TOKEN for Google Sheets (IMPORTDATA), or a
// logged-in leadership session (download from the app).

export const TOKEN_ENV = "SHEET_EXPORT_TOKEN";

export async function csvRoute(request: NextRequest, filename: string, build: () => Promise<string>) {
  const csv = (body: string) => new NextResponse(body, {
    headers: { "Content-Type": "text/csv; charset=utf-8", "Cache-Control": "no-store", "Content-Disposition": `inline; filename="${filename}"` },
  });
  if (request.nextUrl.searchParams.has("token")) {
    const check = checkQueryToken(request, TOKEN_ENV);
    if (check !== "ok") return refusal(check, TOKEN_ENV);
    try { return csv(await build()); } catch (e) { return zodErrorHandler(e); } // bad query → 400, else 500
  }
  return handleRoute(request, LEADERSHIP, async () => csv(await build()));
}
