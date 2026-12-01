import { NextResponse } from "next/server";
import { fanout } from "@/lib/notify";

export const dynamic = "force-dynamic";

export async function POST(req: Request) {
  const body = await req.json().catch(() => null);
  if (!body?.text) return NextResponse.json({ error: "text가 필요해요." }, { status: 400 });
  const result = await fanout({ type: body.type || "notice", text: String(body.text), data: body.data });
  return NextResponse.json(result);
}
