import { NextResponse } from "next/server";
import { authorizeApi } from "@/lib/api-auth";
import { krProgress, krStatus, trendPoints } from "@/lib/kpi";
import { isResponse, readStore, writeStore } from "@/lib/v1-store";

export const dynamic = "force-dynamic";

export async function GET(req: Request, context: { params: Promise<{ id: string }> }) {
  const denied = authorizeApi(req);
  if (denied) return denied;
  const { id } = await context.params;
  const loaded = await readStore();
  if (isResponse(loaded)) return loaded;
  const kr = loaded.state.keyResults.find((item) => item.id === id);
  if (!kr) return NextResponse.json({ error: "KPI가 없어요." }, { status: 404 });
  return NextResponse.json({
    kpi: { ...kr, progress: krProgress(kr), health: krStatus(kr) },
    trend: trendPoints(loaded.state.checkIns, id),
    tasks: loaded.state.issues.filter((issue) => issue.keyResultId === id).map((issue) => ({ id: issue.id, title: issue.title, status: issue.status })),
  });
}

export async function PATCH(req: Request, context: { params: Promise<{ id: string }> }) {
  const denied = authorizeApi(req);
  if (denied) return denied;
  const { id } = await context.params;
  const body = await req.json().catch(() => ({}));
  const loaded = await readStore();
  if (isResponse(loaded)) return loaded;
  const written = await writeStore(loaded, { type: "updateKeyResult", id, patch: body });
  if (written instanceof NextResponse) return written;
  return NextResponse.json(written);
}
