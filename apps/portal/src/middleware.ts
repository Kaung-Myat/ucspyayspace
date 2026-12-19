import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { getToken } from "next-auth/jwt";
import { getAdminHost, getEnv, getRootDomain, stripPort } from "@/lib/env";

const PUBLIC_ADMIN_PATHS = new Set(["/signin", "/unauthorized"]);

async function readJwtToken(req: NextRequest) {
  const env = await getEnv();
  const secret = env.AUTH_SECRET ?? process.env.AUTH_SECRET;
  if (!secret) return null;

  const isSecure =
    req.headers.get("x-forwarded-proto") === "https" ||
    req.nextUrl.protocol === "https:";

  return getToken({
    req,
    secret,
    secureCookie: isSecure,
  });
}

export async function middleware(req: NextRequest) {
  const { pathname } = req.nextUrl;

  // Always let Auth.js routes, health endpoint, and static assets pass through
  if (
    pathname.startsWith("/api/auth") ||
    pathname === "/api/health" ||
    pathname.startsWith("/_next") ||
    pathname.startsWith("/favicon")
  ) {
    return NextResponse.next();
  }

  const host = stripPort(
    req.headers.get("x-forwarded-host") ?? req.headers.get("host"),
  );
  const [adminHost, rootDomainRaw] = await Promise.all([
    getAdminHost(),
    getRootDomain(),
  ]);
  const rootDomain = stripPort(rootDomainRaw);

  // ---------------------------------------------------------------------------
  // 1. Dedicated Admin Command Center host (e.g. ucspyayspace.kaungmratthu.site)
  // ---------------------------------------------------------------------------
  if (host === adminHost) {
    if (PUBLIC_ADMIN_PATHS.has(pathname)) {
      return NextResponse.next();
    }

    // Student Console lives on ROOT_DOMAIN, not the admin host
    if (pathname === "/dashboard" || pathname.startsWith("/dashboard/")) {
      const protocol =
        req.headers.get("x-forwarded-proto") ??
        (req.nextUrl.protocol.replace(":", "") || "https");
      const target = new URL(
        `${pathname}${req.nextUrl.search}`,
        `${protocol}://${rootDomainRaw}`,
      );
      return NextResponse.redirect(target);
    }

    const token = await readJwtToken(req);

    if (!token) {
      const signInUrl = new URL("/signin", req.url);
      signInUrl.searchParams.set("callbackUrl", req.url);
      return NextResponse.redirect(signInUrl);
    }

    if (token.role !== "admin") {
      return NextResponse.redirect(new URL("/unauthorized", req.url));
    }

    // Rewrite internally to /admin/* unless already prefixed
    if (!pathname.startsWith("/admin") && !pathname.startsWith("/api/")) {
      const rewriteUrl = req.nextUrl.clone();
      rewriteUrl.pathname = pathname === "/" ? "/admin" : `/admin${pathname}`;
      return NextResponse.rewrite(rewriteUrl);
    }

    return NextResponse.next();
  }

  // ---------------------------------------------------------------------------
  // 2. Public ROOT_DOMAIN host (or localhost during dev)
  // ---------------------------------------------------------------------------
  const isRootHost =
    host === rootDomain ||
    host === `www.${rootDomain}` ||
    host === "localhost" ||
    host === "127.0.0.1";

  if (isRootHost) {
    // Prevent hitting /admin directly on the public domain
    if (pathname.startsWith("/admin")) {
      return NextResponse.redirect(new URL("/", req.url));
    }

    // Enforce authentication for Student Console (/dashboard/*)
    if (pathname.startsWith("/dashboard")) {
      const token = await readJwtToken(req);
      if (!token) {
        const signInUrl = new URL("/signin", req.url);
        signInUrl.searchParams.set("callbackUrl", req.url);
        return NextResponse.redirect(signInUrl);
      }
    }

    return NextResponse.next();
  }

  return NextResponse.next();
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp|ico)$).*)"],
};
