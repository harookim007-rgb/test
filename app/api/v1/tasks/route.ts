import { NextResponse } from "next/server";
import { authorizeApi } from "@/lib/api-auth";
import { isResponse, readStore, writeStore } from "@/lib/v1-store";
import type { Priority, Status, TeamId } from "@/lib/types";

export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  const denied = authorizeApi(req);
  if (denied) return denied;
  const loaded = await readStore();
  if (isResponse(loaded)) return loaded;
  const url = new URL(req.url);
  const assignee = url.searchParams.get("assignee");
  const tasks = loaded.state.issues
    .filter((issue) => !assignee || issue.assigneeId === assignee)
    .map((issue) => ({
      id: issue.id,
      title: issue.title,
      status: issue.status,
      priority: issue.priority,
      assigneeId: issue.assigneeId,
      due: issue.due,
      keyResultId: issue.keyResultId,
    }));
  return NextResponse.json({ tasks });
}

export async function POST(req: Request) {
  const denied = authorizeApi(req);
  if (denied) return denied;
  const body = await req.json().catch(() => null);
  if (!body?.title) return NextResponse.json({ error: "title이 필요해요." }, { status: 400 });
  const loaded = await readStore();
  if (isResponse(loaded)) return loaded;
  const written = await writeStore(
    loaded,
    {
      type: "createIssue",
      actorId: body.actorId || "ops",
      draft: {
        title: body.title,
        description: body.description || "",
        status: (body.status as Status) || "todo",
        priority: (body.priority as Priority) || "medium",
        teamId: (body.teamId as TeamId) || "ops",
        assigneeId: body.assigneeId ?? null,
        due: body.due ?? null,
        keyResultId: body.keyResultId ?? null,
        kpiContribution: body.kpiContribution ?? null,
      },
    },
    { type: "task.created", text: `새 업무: ${body.title}`, data: { title: body.title } },
  );
  if (written instanceof NextResponse) return written;
  const created = written.state.issues.find((issue) => issue.title === body.title);
  return NextResponse.json({ ...written, task: created }, { status: 201 });
}
