import { NextRequest } from "next/server";

import { handleRoute } from "@/utils/api/server";
import { idSchema } from "@/backend/schemas";
import { getAt } from "@/backend/services/ats";
import { atActorOf } from "../_actor";

type Ctx = { params: Promise<{ id: string }> };

// One AT with its event log.
export async function GET(request: NextRequest, { params }: Ctx) {
  return handleRoute(request, undefined, async () => getAt(idSchema.parse((await params).id), await atActorOf(request)));
}
