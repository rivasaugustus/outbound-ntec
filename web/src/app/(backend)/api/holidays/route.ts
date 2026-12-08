import { NextRequest } from "next/server";

import { handleRoute, parseBody } from "@/utils/api/server";
import { CONFIGURATORS } from "@/lib/auth/access";
import { z } from "zod";
import { createHolidaySchema } from "@/backend/schemas";
import { createHoliday, listHolidays } from "@/backend/services/holidays";

const yearSchema = z.coerce.number().int().min(2000).max(2100).optional();

export async function GET(request: NextRequest) {
  return handleRoute(request, undefined, () =>
    listHolidays(yearSchema.parse(request.nextUrl.searchParams.get("year") ?? undefined))
  );
}

export async function POST(request: NextRequest) {
  return handleRoute(request, CONFIGURATORS, async () => createHoliday(await parseBody(request, createHolidaySchema)), 201);
}
