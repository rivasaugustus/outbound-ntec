import { NextRequest } from "next/server";

import { handleRoute, parseBody } from "@/utils/api/server";
import { CONFIGURATORS, LEADERSHIP } from "@/lib/auth/access";
import { hunterScoreConfigSchema } from "@/backend/schemas";
import { getHunterScoreConfig, updateHunterScoreConfig } from "@/backend/services/metrics";

// Hunter da Semana constants (W_M, W_R, W_A, W_P, K, T_BAR, CAP_P): leadership reads, LO saves the whole set.
export async function GET(request: NextRequest) {
  return handleRoute(request, LEADERSHIP, async () => getHunterScoreConfig());
}

export async function PUT(request: NextRequest) {
  return handleRoute(request, CONFIGURATORS, async () => updateHunterScoreConfig(await parseBody(request, hunterScoreConfigSchema)));
}
