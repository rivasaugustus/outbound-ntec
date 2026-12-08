import { auth } from "@/auth";
import { NextRequest, NextResponse } from "next/server";

type Session = Awaited<ReturnType<typeof auth.api.getSession>>;

// One session read per request: handleRoute's role check and the handler's getActor* share it.
// Each read costs ~5 queries (session, user, member, cycle roles); keyed by the request object,
// so nothing outlives the request (no stale roles).
const sessions = new WeakMap<Request, Promise<Session>>();

/** The request's session (with `access`), read once per request. */
export function sessionOf(request: Request): Promise<Session> {
  let s = sessions.get(request);
  if (!s) {
    // Better Auth wants { headers }; passing the whole NextRequest gave a 500 (template bug)
    s = auth.api.getSession({ headers: request.headers });
    sessions.set(request, s);
    s.catch(() => sessions.delete(request)); // a failed read isn't cached
  }
  return s;
}

/** Usuário logado + acesso (papéis no ciclo ativo, isAdmin, memberId). */
export async function getUserFromRequest(request: NextRequest) {
  const session = await sessionOf(request);

  if (!session?.user || !session.access) {
    return NextResponse.json({ error: "Não autenticado" }, { status: 401 });
  }

  return { ...session.user, access: session.access };
}
