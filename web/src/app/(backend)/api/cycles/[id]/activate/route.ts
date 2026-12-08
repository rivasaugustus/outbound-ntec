import { NextRequest } from "next/server";

import { handleRoute } from "@/utils/api/server";
import { CONFIGURATORS } from "@/lib/auth/access";
import { idSchema } from "@/backend/schemas";
import { activateCycle } from "@/backend/services/cycles";

export async function POST(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  return handleRoute(request, CONFIGURATORS, async () => activateCycle(idSchema.parse((await params).id)));
}
