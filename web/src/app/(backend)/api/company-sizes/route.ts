import { NextRequest } from "next/server";

import { handleRoute, parseBody } from "@/utils/api/server";
import { CONFIGURATORS } from "@/lib/auth/access";
import { createCompanySizeSchema } from "@/backend/schemas";
import { listCompanySizes, createCompanySize } from "@/backend/services/company-sizes";

// Read: anyone logged in (company and contact forms need it). Write: LO only (B3).
export async function GET(request: NextRequest) {
  return handleRoute(request, undefined, () => listCompanySizes());
}

export async function POST(request: NextRequest) {
  return handleRoute(request, CONFIGURATORS, async () => createCompanySize(await parseBody(request, createCompanySizeSchema)), 201);
}
