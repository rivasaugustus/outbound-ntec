import { NextRequest } from "next/server";

import { handleRoute, parseBody } from "@/utils/api/server";
import { CONFIGURATORS } from "@/lib/auth/access";
import { replacePersonaRulesSchema } from "@/backend/schemas";
import { replacePersonaRules } from "@/backend/services/personas";

// "Salvar regras": replaces the whole ordered list. Regexes are validated before saving.
export async function PUT(request: NextRequest) {
  return handleRoute(request, CONFIGURATORS, async () => replacePersonaRules(await parseBody(request, replacePersonaRulesSchema)));
}
