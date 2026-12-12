import { authStepPath } from "@/lib/auth/return-path";
import { getSessionCookie } from "better-auth/cookies";
import { NextResponse, type NextRequest } from "next/server";

const PROTECTED_PREFIXES = ["/onboarding", "/settings", "/admin", "/chat", "/ai"];

export function proxy(request: NextRequest) {
  // Force HTTP -> HTTPS in production so Better Auth origin checks & Secure cookies always succeed
  const proto = request.headers.get("x-forwarded-proto");
  const host = request.headers.get("host") ?? request.nextUrl.hostname;
  const isLocal =
    host.startsWith("localhost") ||
    host.startsWith("127.0.0.1") ||
    host.startsWith("[::1]");

  if (proto === "http" && !isLocal) {
    const httpsUrl = new URL(request.url);
    httpsUrl.protocol = "https:";
    return NextResponse.redirect(httpsUrl, 308);
  }

  const sessionCookie = getSessionCookie(request);
  const pathname = request.nextUrl.pathname;

  const isProtected = PROTECTED_PREFIXES.some(
    (prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`)
  );

  if (isProtected && !sessionCookie) {
    const returnTo = pathname === "/onboarding"
      ? request.nextUrl.searchParams.get("next")
      : pathname + request.nextUrl.search;
    const loginUrl = new URL(authStepPath("/login", returnTo), request.url);
    return NextResponse.redirect(loginUrl);
  }

  return NextResponse.next();
}

export const config = {
  matcher: [
    "/((?!_next/static|_next/image|favicon.ico|icon.svg|share.png|robots.txt|sitemap.xml).*)",
  ],
};
