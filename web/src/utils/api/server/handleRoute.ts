import { NextRequest, NextResponse } from "next/server";
import type { Role } from "@/generated/prisma/enums";
import { blockForbiddenRequests } from "./blockRequest";
import { zodErrorHandler } from "./errorHandlers";
import { ApiError } from "./apiError";
import { getUserFromRequest } from "./getUserFromRequest";

/**
 * Guard + error handling shared by route handlers.
 * `roles` undefined = any logged-in user (admin always passes).
 * The handler returns plain data (sent as JSON) or a NextResponse.
 */
export async function handleRoute(
  request: NextRequest,
  roles: readonly Role[] | undefined,
  handler: () => Promise<unknown>,
  status = 200
): Promise<NextResponse> {
  try {
    const forbidden = await blockForbiddenRequests(request, roles);
    if (forbidden) return forbidden;

    const result = await handler();
    if (result instanceof NextResponse) return result;
    return NextResponse.json(result, { status });
  } catch (error) {
    if (error instanceof NextResponse) return error;
    return zodErrorHandler(error);
  }
}

/** Reads the JSON body and validates it; bad JSON → 400, invalid data → ZodError (400 via handler). */
export async function parseBody<S extends { parse: (data: unknown) => unknown }>(
  request: NextRequest,
  schema: S
): Promise<ReturnType<S["parse"]>> {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    throw new ApiError(400, "Formato de dados inválido - JSON malformado");
  }
  return schema.parse(body) as ReturnType<S["parse"]>;
}

/** Member id of the caller (null for an admin without a member row). Use inside a handleRoute handler. */
export async function getActorMemberId(request: NextRequest): Promise<string | null> {
  const user = await getUserFromRequest(request);
  if (user instanceof NextResponse) throw user;
  return user.access.memberId;
}

/** The caller's access (roles in the cycle, memberId, cycleId). Use inside a handleRoute handler. */
export async function getActorAccess(request: NextRequest) {
  const user = await getUserFromRequest(request);
  if (user instanceof NextResponse) throw user;
  return user.access;
}
