import { NextRequest } from "next/server";

import { handleRoute } from "@/utils/api/server";
import { idSchema } from "@/backend/schemas";
import { listAllocations } from "@/backend/services/allocations";

// Anyone logged in: a hunter needs their sector of the week.
export async function GET(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  return handleRoute(request, undefined, async () => listAllocations(idSchema.parse((await params).id)));
}
