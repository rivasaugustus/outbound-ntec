import { NextRequest, NextResponse } from "next/server";
import { headers } from "next/headers";
import { auth } from "./auth";
import { routeDecision } from "./lib/route-guard";

// All pages require login (except /login); rules in src/lib/route-guard.ts.
export async function proxy(request: NextRequest) {
  const session = await auth.api.getSession({ headers: await headers() });
  const target = routeDecision(request.nextUrl.pathname, session?.user ? { access: session.access ?? null } : null, {
    galleryEnabled: process.env.VERCEL_ENV !== "production",
  });
  if (!target) return NextResponse.next();
  return NextResponse.redirect(new URL(target, request.url));
}

export const config = {
  matcher: [
    "/((?!api|_next/static|_next/image|favicon.ico|icon.png|apple-icon.png|sitemap.xml|robots.txt|icons/|images/|assets/).*)",
  ],
};
