import { NextResponse } from "next/server";
import { exportDocs, importDocs } from "@/lib/notion";
import { normalize } from "@/lib/seed";
import { isWorkspaceShape } from "@/lib/text";
import type { Workspace } from "@/lib/types";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

export async function POST(req: Request) {
  const body = await req.json().catch(() => null);
  if (!body || !isWorkspaceShape(body.state)) {
    return NextResponse.json({ error: "문서 동기화에 필요한 내용이 없어요." }, { status: 400 });
  }
  try {
    const state = normalize(body.state as Workspace);
    const result = body.direction === "import" ? await importDocs(state) : await exportDocs(state, body.docId);
    return NextResponse.json(result);
  } catch (error) {
    return NextResponse.json({ error: error instanceof Error ? error.message : "문서 동기화에 실패했어요." }, { status: 400 });
  }
}
