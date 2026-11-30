import { NextRequest } from "next/server";

import { handleRoute } from "@/utils/api/server";
import { CONFIGURATORS } from "@/lib/auth/access";
import { dateOnlySchema } from "@/backend/schemas";
import { deleteHoliday } from "@/backend/services/holidays";

export async function DELETE(request: NextRequest, { params }: { params: Promise<{ date: string }> }) {
  return handleRoute(request, CONFIGURATORS, async () => deleteHoliday(dateOnlySchema.parse((await params).date)));
}
