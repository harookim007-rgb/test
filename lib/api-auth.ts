import { createHash, timingSafeEqual } from "crypto";
import { NextResponse } from "next/server";

export function apiKeyConfigured(): boolean {
  return Boolean(process.env.ARK_API_KEY && process.env.ARK_API_KEY.trim());
}

export function apiKeyOk(given: string | null | undefined): boolean {
  const key = process.env.ARK_API_KEY;
  if (!key || !given) return false;
  const a = createHash("sha256").update(key).digest();
  const b = createHash("sha256").update(given).digest();
  return timingSafeEqual(a, b);
}

export function presentedKey(req: Request): string {
  const header = req.headers.get("authorization") ?? "";
  if (header.toLowerCase().startsWith("bearer ")) return header.slice(7).trim();
  return req.headers.get("x-api-key")?.trim() ?? "";
}

export function authorizeApi(req: Request): NextResponse | null {
  if (!apiKeyConfigured()) {
    return NextResponse.json({ error: "ARK_API_KEY가 설정되지 않았어요. 화면은 그대로 쓸 수 있어요." }, { status: 503 });
  }
  if (!apiKeyOk(presentedKey(req))) {
    return NextResponse.json({ error: "API 키가 달라요." }, { status: 401 });
  }
  return null;
}
