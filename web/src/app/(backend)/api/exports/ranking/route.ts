import { NextRequest } from "next/server";

import { rankingCsvQuery } from "@/backend/schemas";
import { rankingCsv } from "@/backend/services/exports";
import { csvRoute } from "../_csv";

export const maxDuration = 60;

// Competição as CSV: `view=ciclo` (sum of the weekly Notas, default) or `view=semanas`; `cycleId` default the current cycle.
export async function GET(request: NextRequest) {
  return csvRoute(request, "ranking.csv", async () => {
    const q = rankingCsvQuery.parse(Object.fromEntries(request.nextUrl.searchParams));
    return rankingCsv(q.view, q.cycleId);
  });
}
