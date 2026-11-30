import { NextRequest } from "next/server";

import { handleRoute } from "@/utils/api/server";
import { listContactsQuery } from "@/backend/schemas";
import { listContacts } from "@/backend/services/contacts";
import { actorOf } from "./_actor";

// Contatos: the caller's (hunters) or everyone's/one hunter's (leadership, B4). Paginated.
export async function GET(request: NextRequest) {
  return handleRoute(request, undefined, async () =>
    listContacts(listContactsQuery.parse(Object.fromEntries(request.nextUrl.searchParams)), await actorOf(request))
  );
}
