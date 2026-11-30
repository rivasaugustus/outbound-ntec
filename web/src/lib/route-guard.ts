import type { Access } from "@/lib/auth/access";
import { ALL_APP_ROUTES, hasAppAccess, navFor } from "@/lib/nav";

// Page access, decided in one pure function (used by src/proxy.ts; unit-tested).
// Every page needs login except /login. No role (and not admin) → /aguardando.

export const HOME = "/inicio";
export const WAITING = "/aguardando";
export const LOGIN = "/login";
const ALWAYS_OPEN_WHEN_LOGGED = ["/logout"];
/** Component gallery: open without login outside production (local + Vercel previews). */
export const GALLERY = "/componentes";

const matches = (pathname: string, route: string) => pathname === route || pathname.startsWith(`${route}/`);

/** null = let the request through; string = redirect there. */
export function routeDecision(
  pathname: string,
  session: { access: Access | null } | null,
  { galleryEnabled = false }: { galleryEnabled?: boolean } = {}
): string | null {
  if (galleryEnabled && matches(pathname, GALLERY)) return null;
  if (!session) return matches(pathname, LOGIN) ? null : LOGIN;
  if (ALWAYS_OPEN_WHEN_LOGGED.some((r) => matches(pathname, r))) return null;

  const allowedIn = hasAppAccess(session.access);
  if (!allowedIn) return matches(pathname, WAITING) ? null : WAITING;

  if (pathname === "/" || matches(pathname, LOGIN) || matches(pathname, WAITING)) return HOME;

  // An app page this person's roles don't include → home (e.g. a hunter on /ciclos).
  const isAppRoute = ALL_APP_ROUTES.some((r) => matches(pathname, r));
  if (isAppRoute) {
    const allowed = navFor(session.access).flatMap((s) => s.routes.map((r) => r.href));
    if (!allowed.some((r) => matches(pathname, r))) return HOME;
  }
  return null;
}
