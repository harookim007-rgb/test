import { NextResponse } from "next/server";
import { COOKIE, safeEqual, signPasscode, teamPasscode } from "@/lib/session";

export const dynamic = "force-dynamic";

function secure(req: Request): boolean {
  const proto = req.headers.get("x-forwarded-proto");
  if (proto) return proto.split(",")[0].trim() === "https";
  return false;
}

export async function GET() {
  return NextResponse.json({ required: Boolean(teamPasscode()) });
}

export async function POST(req: Request) {
  const body = await req.json().catch(() => ({}));
  if (body.logout) {
    const res = NextResponse.json({ ok: true });
    res.cookies.set(COOKIE, "", { httpOnly: true, path: "/", maxAge: 0 });
    return res;
  }
  const pass = teamPasscode();
  if (!pass) return NextResponse.json({ ok: true, required: false });
  await new Promise((resolve) => setTimeout(resolve, 350));
  const given = String(body.passcode ?? "");
  const expected = await signPasscode(pass);
  const actual = await signPasscode(given);
  if (!safeEqual(actual, expected)) {
    return NextResponse.json({ ok: false, error: "패스코드가 달라요." }, { status: 401 });
  }
  const res = NextResponse.json({ ok: true });
  res.cookies.set(COOKIE, expected, {
    httpOnly: true,
    sameSite: "lax",
    secure: secure(req),
    path: "/",
    maxAge: 60 * 60 * 24 * 45,
  });
  return res;
}
