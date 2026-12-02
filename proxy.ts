import { NextResponse, type NextRequest } from "next/server";
import { SESSION_COOKIE } from "@/lib/admin/session";

/**
 * Admin area: an optimistic check only (is there a session cookie at all?) so signed-out visitors go
 * straight to the sign-in page. The real check runs on the server for every page, action and file.
 */
export function proxy(req: NextRequest) {
  const { pathname, search } = req.nextUrl;
  const isLogin = pathname === "/geyfsp/admin/login";
  let res: NextResponse;
  if (!isLogin && !req.cookies.has(SESSION_COOKIE)) {
    const url = new URL("/geyfsp/admin/login", req.url);
    if (pathname !== "/geyfsp/admin") url.searchParams.set("next", pathname + search);
    res = NextResponse.redirect(url);
  } else {
    res = NextResponse.next();
  }
  res.headers.set("X-Robots-Tag", "noindex, nofollow");
  res.headers.set("Cache-Control", "private, no-store");
  res.headers.set("Referrer-Policy", "no-referrer");
  res.headers.set("X-Frame-Options", "SAMEORIGIN");
  return res;
}

export const config = { matcher: ["/geyfsp/admin", "/geyfsp/admin/:path*"] };
