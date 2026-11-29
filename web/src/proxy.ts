import { NextRequest, NextResponse } from "next/server";
import { headers } from "next/headers";
import { auth } from "./auth";
import { hasAnyRole, LEADERSHIP } from "./lib/auth/access";

// Configuration for different page types
const ROUTE_CONFIG = {
  authRequired: [
    "/inicio",
    "/dashboard",
    "/perfil",
    "/settings",
  ],
  
  // Painel da liderança: CN, LO, GC (ou admin)
  adminRequired: [
    "/admin/**",
  ],
  
  redirectIfAuth: [
    "/login",
  ],
  
  // Special routes with custom logic
  specialRoutes: [
    "/admin", // Special handling for /admin route
  ]
};

// Helper function to check if path matches any pattern
function matchesAnyPattern(pathname: string, patterns: string[]): boolean {
  return patterns.some(pattern => {
    if (pattern.endsWith('**')) {
      const basePattern = pattern.slice(0, -2);
      return pathname.startsWith(basePattern);
    }
    return pathname === pattern || pathname.startsWith(pattern + '/');
  });
}



export async function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;
  
  const session = await auth.api.getSession({
    headers: await headers()
  });
  
  const access = session?.access;
  const isAuthenticated = !!session?.user;

  // Handle /admin special route
  if (pathname === "/admin") {
    if (!isAuthenticated) {
      return NextResponse.next();
    }
    
    if (hasAnyRole(access, LEADERSHIP)) {
      // Redirect admin users to dashboard
      return NextResponse.redirect(new URL("/admin/dashboard", request.url));
    } else {
      // Redirect non-admin authenticated users to home
      return NextResponse.redirect(new URL("/", request.url));
    }
  }

  
  if (matchesAnyPattern(pathname, ROUTE_CONFIG.redirectIfAuth)) {
    if (isAuthenticated) {
      return NextResponse.redirect(new URL("/inicio", request.url));
    }
    return NextResponse.next();
  }

  if (matchesAnyPattern(pathname, ROUTE_CONFIG.adminRequired)) {
    if (!isAuthenticated) {
      return NextResponse.redirect(new URL("/admin", request.url));
    }
    
    if (!hasAnyRole(access, LEADERSHIP)) {
      return NextResponse.redirect(new URL("/", request.url));
    }
    
    return NextResponse.next();
  }

  if (matchesAnyPattern(pathname, ROUTE_CONFIG.authRequired)) {
    if (!isAuthenticated) {
      return NextResponse.redirect(new URL("/login", request.url));
    }
    return NextResponse.next();
  }

  return NextResponse.next();
}

export const config = {
  matcher: [
    "/((?!api|_next/static|_next/image|favicon.ico|sitemap.xml|robots.txt).*)",
  ]
};