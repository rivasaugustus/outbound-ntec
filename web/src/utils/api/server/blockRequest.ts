import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/auth";
import type { Role } from "@/generated/prisma/enums";
import { hasAnyRole } from "@/lib/auth/access";
import { headers } from "next/headers";

export async function blockForbiddenRequests(
  request: NextRequest,
  allowedRoles?: readonly Role[] // indefinido = basta estar logado; admin sempre passa
) {
  const session = await auth.api.getSession({ ...request, headers: await headers() });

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
