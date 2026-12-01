import { NextResponse } from "next/server";
import { authorizeApi } from "@/lib/api-auth";
import { isResponse, readStore, writeStore } from "@/lib/v1-store";

export const dynamic = "force-dynamic";

export async function PATCH(req: Request, context: { params: Promise<{ id: string }> }) {
  const denied = authorizeApi(req);
  if (denied) return denied;
  const { id } = await context.params;
  const body = await req.json().catch(() => ({}));
  const loaded = await readStore();
  if (isResponse(loaded)) return loaded;
  const before = loaded.state.issues.find((issue) => issue.id === id);
  if (!before) return NextResponse.json({ error: "업무가 없어요." }, { status: 404 });
  const written = await writeStore(
    loaded,
    { type: "updateIssue", id, actorId: body.actorId || "ops", patch: body },
    { type: "task.updated", text: `${id} 업데이트: ${body.status || before.status}`, data: { id, patch: body } },
  );
  if (written instanceof NextResponse) return written;
  return NextResponse.json({ ...written, task: written.state.issues.find((issue) => issue.id === id) });
}
