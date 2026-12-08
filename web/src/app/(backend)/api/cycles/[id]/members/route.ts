import { NextRequest } from "next/server";

import { handleRoute } from "@/utils/api/server";
import { LEADERSHIP } from "@/lib/auth/access";
import { idSchema } from "@/backend/schemas";
import { cycleMembers } from "@/backend/services/cycles";

// "Quem participa": people with a role in the cycle (leadership).
export async function GET(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  return handleRoute(request, LEADERSHIP, async () => cycleMembers(idSchema.parse((await params).id)));
}
