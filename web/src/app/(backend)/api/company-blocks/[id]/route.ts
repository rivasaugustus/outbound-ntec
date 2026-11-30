import { NextRequest } from "next/server";

import { handleRoute } from "@/utils/api/server";
import { CONFIGURATORS } from "@/lib/auth/access";
import { idSchema } from "@/backend/schemas";
import { deleteCompanyBlock } from "@/backend/services/company-blocks";

// Removes a manual block. Automatic (90-day) blocks end on their own.
export async function DELETE(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  return handleRoute(request, CONFIGURATORS, async () => deleteCompanyBlock(idSchema.parse((await params).id)));
}
