import { NextResponse } from "next/server";
import { isResponse, readStore, writeStore } from "@/lib/v1-store";

export const dynamic = "force-dynamic";

export async function POST(req: Request) {
  const expected = process.env.GOOGLE_CHAT_INBOUND_TOKEN;
  if (!expected) return NextResponse.json({ error: "인바운드 토큰이 설정되지 않았어요." }, { status: 503 });
  const given = req.headers.get("x-chat-token") || new URL(req.url).searchParams.get("token") || "";
  if (given !== expected) return NextResponse.json({ error: "토큰이 달라요." }, { status: 401 });
  const body = await req.json().catch(() => ({}));
  const text = String(body.text || body.message?.text || "");
  const match = text.match(/(\S+)\s+([0-9.]+)\s*(.*)/);
  if (!match) return NextResponse.json({ error: "형식: KPI아이디 숫자 메모" }, { status: 400 });
  const loaded = await readStore();
  if (isResponse(loaded)) return loaded;
  const written = await writeStore(
    loaded,
    { type: "checkIn", keyResultId: match[1], value: Number(match[2]), comment: match[3] || "Google Chat", actorId: "ops" },
    { type: "kpi.checkin", text: `Chat 체크인 ${match[1]} ${match[2]}` },
  );
  if (written instanceof NextResponse) return written;
  return NextResponse.json({ ok: true });
}
