import { NextRequest } from "next/server";

import { handleRoute, parseBody } from "@/utils/api/server";
import { CONFIGURATORS, LEADERSHIP } from "@/lib/auth/access";
import { createExperimentSchema, listExperimentsQuery } from "@/backend/schemas";
import { createExperiment, listExperiments } from "@/backend/services/experiments";

// Testes A/B (A5d, B15). Read: leadership (with the comparison). Write: LO only (B3).
export async function GET(request: NextRequest) {
  return handleRoute(request, LEADERSHIP, async () => listExperiments(listExperimentsQuery.parse(Object.fromEntries(request.nextUrl.searchParams))));
}

export async function POST(request: NextRequest) {
  return handleRoute(request, CONFIGURATORS, async () => createExperiment(await parseBody(request, createExperimentSchema)), 201);
}
