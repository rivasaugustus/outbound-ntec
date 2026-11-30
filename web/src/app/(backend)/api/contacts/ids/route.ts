import { NextRequest } from "next/server";

import { handleRoute } from "@/utils/api/server";
import { listContactsQuery } from "@/backend/schemas";
import { listContactIds } from "@/backend/services/contacts";
import { actorOf } from "../_actor";

// "Selecionar todos os N do filtro": ids of every matching approach (up to 1000).
export async function GET(request: NextRequest) {
  return handleRoute(request, undefined, async () =>
    listContactIds(listContactsQuery.parse(Object.fromEntries(request.nextUrl.searchParams)), await actorOf(request))
  );
}
