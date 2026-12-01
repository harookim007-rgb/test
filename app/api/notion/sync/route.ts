import { NextResponse } from "next/server";
import { syncIssues } from "@/lib/notion";
import { normalize } from "@/lib/seed";
import { isWorkspaceShape } from "@/lib/text";
import type { Workspace } from "@/lib/types";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

export async function POST(req: Request) {
  const body = await req.json().catch(() => null);
  if (!body || !isWorkspaceShape(body.state)) {
    return NextResponse.json({ error: "동기화할 워크스페이스가 없어요." }, { status: 400 });
  }
  try {
    const result = await syncIssues(normalize(body.state as Workspace));
    return NextResponse.json(result);
  } catch (error) {
    return NextResponse.json({ error: error instanceof Error ? error.message : "동기화에 실패했어요." }, { status: 400 });
  }
}
