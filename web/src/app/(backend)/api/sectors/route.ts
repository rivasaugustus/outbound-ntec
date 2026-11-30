import { NextRequest } from "next/server";

import { handleRoute, parseBody } from "@/utils/api/server";
import { CONFIGURATORS } from "@/lib/auth/access";
import { createSectorSchema } from "@/backend/schemas";
import { listSectors, createSector } from "@/backend/services/sectors";

// Read: anyone logged in (company and contact forms need it). Write: LO only (B3).
export async function GET(request: NextRequest) {
  return handleRoute(request, undefined, () => listSectors());
}

export async function POST(request: NextRequest) {
  return handleRoute(request, CONFIGURATORS, async () => createSector(await parseBody(request, createSectorSchema)), 201);
}
