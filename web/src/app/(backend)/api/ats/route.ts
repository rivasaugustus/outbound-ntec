import { NextRequest } from "next/server";

import { handleRoute } from "@/utils/api/server";
import { listAtsQuery } from "@/backend/schemas";
import { listAts } from "@/backend/services/ats";
import { atActorOf } from "./_actor";

// ATs: the caller's (hunters) or everyone's / one hunter's (leadership). `queue=true` = reconciliation queue.
export async function GET(request: NextRequest) {
  return handleRoute(request, undefined, async () => listAts(listAtsQuery.parse(Object.fromEntries(request.nextUrl.searchParams)), await atActorOf(request)));
}
