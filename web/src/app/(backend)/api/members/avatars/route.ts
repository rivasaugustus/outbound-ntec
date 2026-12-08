import { NextRequest } from "next/server";

import { handleRoute } from "@/utils/api/server";
import { memberAvatars } from "@/backend/services/members";

// B1c: Google account photos by member, for the avatars. Any logged-in person.
export async function GET(request: NextRequest) {
  return handleRoute(request, undefined, () => memberAvatars());
}
