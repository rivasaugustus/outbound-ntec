import { NextRequest } from "next/server";

import { handleRoute, parseBody } from "@/utils/api/server";
import { CONFIGURATORS } from "@/lib/auth/access";
import { idSchema, updatePersonaSchema } from "@/backend/schemas";
import { updatePersona } from "@/backend/services/personas";

export async function PATCH(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  return handleRoute(request, CONFIGURATORS, async () => {
    const id = idSchema.parse((await params).id);
    return updatePersona(id, await parseBody(request, updatePersonaSchema));
  });
}
