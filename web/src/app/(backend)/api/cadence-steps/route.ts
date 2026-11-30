import { NextRequest } from "next/server";

import { handleRoute, parseBody } from "@/utils/api/server";
import { CONFIGURATORS } from "@/lib/auth/access";
import { saveCadenceSchema } from "@/backend/schemas";
import { getCadence, saveCadence } from "@/backend/services/cadence";

// Read: anyone logged in ({ steps, inProgress }). Write: LO (B3). Steps are never removed or renumbered.
export async function GET(request: NextRequest) {
  return handleRoute(request, undefined, () => getCadence());
}

export async function PUT(request: NextRequest) {
  return handleRoute(request, CONFIGURATORS, async () => saveCadence(await parseBody(request, saveCadenceSchema)));
}
