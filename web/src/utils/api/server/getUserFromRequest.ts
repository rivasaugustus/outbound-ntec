import { auth } from "@/auth";
import { NextRequest, NextResponse } from "next/server";

/** Usuário logado + acesso (papéis no ciclo ativo, isAdmin, memberId). */
export async function getUserFromRequest(request: NextRequest) {
  // Better Auth espera { headers }; passar o NextRequest inteiro gerava 500 (bug herdado do template)
  const session = await auth.api.getSession({ headers: request.headers });

  if (!session?.user || !session.access) {
    return NextResponse.json({ error: "Não autenticado" }, { status: 401 });
  }

  return { ...session.user, access: session.access };
}
