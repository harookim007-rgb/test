import { NextResponse } from "next/server";
import { authorizeApi } from "@/lib/api-auth";
import { krProgress, krStatus } from "@/lib/kpi";
import { isResponse, readStore, writeStore } from "@/lib/v1-store";

export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  const denied = authorizeApi(req);
  if (denied) return denied;
  const loaded = await readStore();
  if (isResponse(loaded)) return loaded;
  const rows = loaded.state.keyResults.map((kr) => {
    const goal = loaded.state.goals.find((item) => item.id === kr.goalId);
    return { ...kr, progress: krProgress(kr), health: krStatus(kr), goal: goal?.title ?? null };
  });
  return NextResponse.json({ kpis: rows });
}

export async function POST(req: Request) {
  const denied = authorizeApi(req);
  if (denied) return denied;
  const body = await req.json().catch(() => null);
  if (!body?.title || !body.goalId || !body.ownerId) {
    return NextResponse.json({ error: "title, goalId, ownerId가 필요해요." }, { status: 400 });
  }
  const loaded = await readStore();
  if (isResponse(loaded)) return loaded;
  const written = await writeStore(loaded, {
    type: "createKeyResult",
    actorId: body.actorId || "ops",
    keyResult: {
      goalId: body.goalId,
      title: body.title,
      ownerId: body.ownerId,
      unit: body.unit || "건",
      start: Number(body.start ?? 0),
      current: Number(body.current ?? 0),
      target: Number(body.target ?? 1),
      due: body.due ?? null,
    },
  });
  if (written instanceof NextResponse) return written;
  return NextResponse.json(written, { status: 201 });
}
