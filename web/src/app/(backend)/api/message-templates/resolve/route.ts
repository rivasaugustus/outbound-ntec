import { NextRequest } from "next/server";

import { handleRoute } from "@/utils/api/server";
import { resolveTemplatesQuery } from "@/backend/schemas";
import { resolveTemplates } from "@/backend/services/message-templates";

// Per active step: the text a contact with these keys gets, and where it comes from.
export async function GET(request: NextRequest) {
  return handleRoute(request, undefined, () => resolveTemplates(resolveTemplatesQuery.parse(Object.fromEntries(request.nextUrl.searchParams))));
}
