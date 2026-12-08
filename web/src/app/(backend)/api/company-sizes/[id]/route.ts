import { NextRequest } from "next/server";

import { handleRoute, parseBody } from "@/utils/api/server";
import { CONFIGURATORS } from "@/lib/auth/access";
import { idSchema, updateCompanySizeSchema } from "@/backend/schemas";
import { updateCompanySize, deleteCompanySize } from "@/backend/services/company-sizes";

type Ctx = { params: Promise<{ id: string }> };

export async function PATCH(request: NextRequest, { params }: Ctx) {
  return handleRoute(request, CONFIGURATORS, async () => {
    const id = idSchema.parse((await params).id);
    return updateCompanySize(id, await parseBody(request, updateCompanySizeSchema));
  });
}

// In use → 409 ("desative em vez de excluir").
export async function DELETE(request: NextRequest, { params }: Ctx) {
  return handleRoute(request, CONFIGURATORS, async () => deleteCompanySize(idSchema.parse((await params).id)));
}
