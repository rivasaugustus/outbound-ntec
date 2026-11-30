import { NextRequest } from "next/server";

import { handleRoute, parseBody } from "@/utils/api/server";
import { suggestPersonaSchema } from "@/backend/schemas";
import { suggestPersonaFor } from "@/backend/services/personas";

// "Testar a sugestão": persona for a job title/headline with the saved rules. Read-only.
export async function POST(request: NextRequest) {
  return handleRoute(request, undefined, async () => {
    const { jobTitle, headline } = await parseBody(request, suggestPersonaSchema);
    return suggestPersonaFor(jobTitle, headline);
  });
}
