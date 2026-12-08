import { NextRequest } from "next/server";

import { handleRoute, parseBody } from "@/utils/api/server";
import { CONFIGURATORS } from "@/lib/auth/access";
import { listTemplatesQuery, saveTemplateSchema } from "@/backend/schemas";
import { listTemplates, saveTemplate } from "@/backend/services/message-templates";

const query = (r: NextRequest) => Object.fromEntries(r.nextUrl.searchParams);

// Read: anyone logged in (Modelos de mensagem is read-only for everyone). Write: LO.
export async function GET(request: NextRequest) {
  return handleRoute(request, undefined, () => listTemplates(listTemplatesQuery.parse(query(request))));
}

/** Saves a new version of a combination's text (never overwrites). */
export async function POST(request: NextRequest) {
  return handleRoute(request, CONFIGURATORS, async () => saveTemplate(await parseBody(request, saveTemplateSchema)), 201);
}
