import { NextRequest } from "next/server";

import { handleRoute, parseBody } from "@/utils/api/server";
import { CONFIGURATORS } from "@/lib/auth/access";
import { idSchema, updateSectorSchema } from "@/backend/schemas";
import { updateSector, deleteSector } from "@/backend/services/sectors";

type Ctx = { params: Promise<{ id: string }> };

export async function PATCH(request: NextRequest, { params }: Ctx) {
  return handleRoute(request, CONFIGURATORS, async () => {
    const id = idSchema.parse((await params).id);
    return updateSector(id, await parseBody(request, updateSectorSchema));
  });
}

// In use → 409 ("desative em vez de excluir").
export async function DELETE(request: NextRequest, { params }: Ctx) {
  return handleRoute(request, CONFIGURATORS, async () => deleteSector(idSchema.parse((await params).id)));
}
