import { NextResponse } from "next/server";
import { loadWorkspace, saveWorkspace } from "@/lib/db";
import { normalize } from "@/lib/seed";
import { isWorkspaceShape } from "@/lib/text";
import type { Workspace } from "@/lib/types";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    return NextResponse.json(await loadWorkspace());
  } catch (error) {
    return NextResponse.json({ error: error instanceof Error ? error.message : "불러오지 못했어요." }, { status: 500 });
  }
}

export async function PUT(req: Request) {
  const body = await req.json().catch(() => null);
  if (!body || !isWorkspaceShape(body.state) || typeof body.baseVersion !== "number") {
    return NextResponse.json({ error: "저장할 내용이 올바르지 않아요." }, { status: 400 });
  }
  try {
    const result = await saveWorkspace(body.baseVersion, normalize(body.state as Workspace));
    if (!result.ok) return NextResponse.json(result, { status: 409 });
    return NextResponse.json(result);
  } catch (error) {
    return NextResponse.json({ error: error instanceof Error ? error.message : "저장하지 못했어요." }, { status: 500 });
  }
}
