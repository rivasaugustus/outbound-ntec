import { NextRequest } from "next/server";

import { handleRoute } from "@/utils/api/server";
import { listPersonas } from "@/backend/services/personas";

// Personas with their ordered rules. Anyone logged in (the contact form shows personas).
export async function GET(request: NextRequest) {
  return handleRoute(request, undefined, () => listPersonas());
}
