import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { COOKIE, safeEqual, signPasscode, teamPasscode } from "./lib/session";

export async function middleware(req: NextRequest) {
  const pass = teamPasscode();
  if (!pass) return NextResponse.next();
  const { pathname } = req.nextUrl;
  if (
    pathname === "/login" ||
    pathname.startsWith("/api/auth") ||
    pathname.startsWith("/api/v1") ||
    pathname === "/api/integrations/google-chat"
  ) {
    return NextResponse.next();
  }
  const got = req.cookies.get(COOKIE)?.value ?? "";
  const expected = await signPasscode(pass);
  if (safeEqual(got, expected)) return NextResponse.next();
  if (pathname.startsWith("/api/")) {
    return NextResponse.json({ error: "인증이 필요해요." }, { status: 401 });
  }
  const url = req.nextUrl.clone();
  url.pathname = "/login";
  url.searchParams.set("next", pathname);
  return NextResponse.redirect(url);
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico|icon.svg).*)"],
};
