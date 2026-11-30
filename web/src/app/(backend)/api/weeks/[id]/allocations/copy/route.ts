import { NextRequest } from "next/server";

import { handleRoute, parseBody } from "@/utils/api/server";
import { CONFIGURATORS } from "@/lib/auth/access";
import { copyAllocationsSchema, idSchema } from "@/backend/schemas";
import { copyAllocations } from "@/backend/services/allocations";

// "Copiar S08 para S09": replaces this week's allocations with the source week's.
export async function POST(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  return handleRoute(request, CONFIGURATORS, async () => {
    const weekId = idSchema.parse((await params).id);
    const { fromWeekId } = await parseBody(request, copyAllocationsSchema);
    return copyAllocations(weekId, fromWeekId);
  });
}
