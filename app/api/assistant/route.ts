import { createGateway, gateway, generateText, stepCountIs, tool } from "ai";
import { NextResponse } from "next/server";
import { z } from "zod";
import { aiEnabled, aiModelName } from "@/lib/assistant";
import { loadWorkspace, saveWorkspace } from "@/lib/db";
import { krProgress, krStatus } from "@/lib/kpi";
import { reducer } from "@/lib/reducer";
import { normalize } from "@/lib/seed";
import { isWorkspaceShape } from "@/lib/text";
import type { Status, Workspace } from "@/lib/types";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

function model() {
  const name = aiModelName();
  if (process.env.AI_GATEWAY_API_KEY) return gateway(name);
  return createGateway({
    apiKey: process.env.OPENAI_API_KEY || "",
    baseURL: process.env.OPENAI_BASE_URL || "https://api.openai.com/v1",
  })(name);
}

export async function GET() {
  return NextResponse.json({ enabled: aiEnabled() });
}

export async function POST(req: Request) {
  if (!aiEnabled()) return NextResponse.json({ enabled: false, error: "AI 키가 없어요." }, { status: 503 });
  const body = await req.json().catch(() => null);
  if (!body || !isWorkspaceShape(body.state) || typeof body.prompt !== "string") {
    return NextResponse.json({ error: "질문과 워크스페이스가 필요해요." }, { status: 400 });
  }
  let state = normalize(body.state as Workspace);
  const actorId = typeof body.actorId === "string" ? body.actorId : "haru";
  try {
    const result = await generateText({
      model: model(),
      system: "너는 Ark Academy 팀 도우미다. 한국어로 짧게 답한다. 금액, 연락처, 학생 이름은 만들지 않는다. 업무를 바꾸려면 도구를 쓴다.",
      prompt: body.prompt,
      stopWhen: stepCountIs(4),
      tools: {
        teamStatus: tool({
          description: "현재 팀 KPI 진행과 열린 업무를 요약한다.",
          inputSchema: z.object({}),
          execute: async () => ({
            kpis: state.keyResults.map((kr) => ({ id: kr.id, title: kr.title, progress: krProgress(kr), health: krStatus(kr), current: kr.current, target: kr.target, unit: kr.unit })),
            openTasks: state.issues.filter((issue) => issue.status !== "done" && issue.status !== "canceled").slice(0, 12).map((issue) => ({ id: issue.id, title: issue.title, assigneeId: issue.assigneeId, status: issue.status })),
          }),
        }),
        draftCheckIn: tool({
          description: "KPI 체크인 문장을 초안만 만든다. 저장하지 않는다.",
          inputSchema: z.object({ keyResultId: z.string() }),
          execute: async ({ keyResultId }) => {
            const kr = state.keyResults.find((item) => item.id === keyResultId);
            if (!kr) return { error: "KPI가 없어요." };
            return { draft: `${kr.title}은 지금 ${kr.current}${kr.unit} / 목표 ${kr.target}${kr.unit} (${krProgress(kr)}%)입니다. 이번 주 막힌 점과 다음 한 가지를 적어 주세요.` };
          },
        }),
        createTask: tool({
          description: "팀 업무를 새로 만든다.",
          inputSchema: z.object({ title: z.string(), assigneeId: z.string().optional(), keyResultId: z.string().optional() }),
          execute: async ({ title, assigneeId, keyResultId }) => {
            state = reducer(state, { type: "createIssue", actorId, draft: { title, assigneeId: assigneeId ?? null, keyResultId: keyResultId ?? null, teamId: "ops" } });
            return { ok: true, title };
          },
        }),
        updateTask: tool({
          description: "업무 상태를 바꾼다.",
          inputSchema: z.object({ id: z.string(), status: z.enum(["backlog", "todo", "in_progress", "in_review", "done", "canceled"]) }),
          execute: async ({ id, status }) => {
            state = reducer(state, { type: "updateIssue", id, actorId, patch: { status: status as Status } });
            return { ok: true, id, status };
          },
        }),
      },
    });
    const loaded = await loadWorkspace();
    if (loaded.persistence !== "local" && typeof body.baseVersion === "number") {
      const saved = await saveWorkspace(body.baseVersion, state);
      if (!saved.ok) return NextResponse.json({ error: "저장이 겹쳤어요.", text: result.text }, { status: 409 });
    }
    return NextResponse.json({ text: result.text, state });
  } catch (error) {
    return NextResponse.json({ error: error instanceof Error ? error.message : "도우미가 답하지 못했어요." }, { status: 502 });
  }
}
