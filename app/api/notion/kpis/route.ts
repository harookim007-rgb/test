import { NextResponse } from "next/server";
import { syncKpis } from "@/lib/notion-kpi";
import { normalize } from "@/lib/seed";
import { isWorkspaceShape } from "@/lib/text";
import type { Workspace } from "@/lib/types";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

export async function POST(req: Request) {
  const body = await req.json().catch(() => null);
  if (!body || !isWorkspaceShape(body.state)) return NextResponse.json({ error: "워크스페이스가 필요해요." }, { status: 400 });
  try {
    return NextResponse.json(await syncKpis(normalize(body.state as Workspace)));
  } catch (error) {
    return NextResponse.json({ error: error instanceof Error ? error.message : "KPI 동기화에 실패했어요." }, { status: 400 });
  }
}
