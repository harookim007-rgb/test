import { NextResponse } from "next/server";
import { authorizeApi } from "@/lib/api-auth";
import { isResponse, readStore, writeStore } from "@/lib/v1-store";

export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  const denied = authorizeApi(req);
  if (denied) return denied;
  const loaded = await readStore();
  if (isResponse(loaded)) return loaded;
  const url = new URL(req.url);
  const kpi = url.searchParams.get("kpi");
  const checkins = loaded.state.checkIns.filter((item) => !kpi || item.keyResultId === kpi);
  return NextResponse.json({ checkins });
}

export async function POST(req: Request) {
  const denied = authorizeApi(req);
  if (denied) return denied;
  const body = await req.json().catch(() => null);
  if (!body?.keyResultId || body.value === undefined) {
    return NextResponse.json({ error: "keyResultId와 value가 필요해요." }, { status: 400 });
  }
  const loaded = await readStore();
  if (isResponse(loaded)) return loaded;
  const kr = loaded.state.keyResults.find((item) => item.id === body.keyResultId);
  if (!kr) return NextResponse.json({ error: "KPI가 없어요." }, { status: 404 });
  const written = await writeStore(
    loaded,
    {
      type: "checkIn",
      keyResultId: body.keyResultId,
      value: Number(body.value),
      comment: body.comment || "",
      actorId: body.actorId || "ops",
      status: body.status,
    },
    { type: "kpi.checkin", text: `${kr.title} 체크인 ${body.value}${kr.unit}. ${body.comment || ""}`.trim(), data: { keyResultId: body.keyResultId, value: body.value } },
  );
  if (written instanceof NextResponse) return written;
  return NextResponse.json(written, { status: 201 });
}
