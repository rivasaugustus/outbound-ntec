import { NextRequest } from "next/server";

import { handleRoute } from "@/utils/api/server";
import { CONFIGURATORS } from "@/lib/auth/access";
import { idSchema } from "@/backend/schemas";
import { deactivateTemplate } from "@/backend/services/message-templates";

// Deactivates (never deletes) a combination's own text, so it inherits again. Default texts → 409.
export async function DELETE(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  return handleRoute(request, CONFIGURATORS, async () => deactivateTemplate(idSchema.parse((await params).id)));
}
