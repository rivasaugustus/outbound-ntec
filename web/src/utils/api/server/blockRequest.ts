import { NextRequest, NextResponse } from "next/server";
import type { Role } from "@/generated/prisma/enums";
import { hasAnyRole } from "@/lib/auth/access";
import { sessionOf } from "./getUserFromRequest";

export async function blockForbiddenRequests(
  request: NextRequest,
  allowedRoles?: readonly Role[] // indefinido = basta estar logado; admin sempre passa
) {
  const session = await sessionOf(request);

  if (!session?.user) {
    return NextResponse.json(
      { error: "Não autorizado - Faça login para continuar" },
      { status: 401 }
    );
  }

  if (!hasAnyRole(session.access, allowedRoles)) {
    return NextResponse.json(
      { error: "Acesso negado - Permissões insuficientes" },
      { status: 403 }
    );
  }

  return null;
}
