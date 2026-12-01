import { NextResponse } from "next/server";
import { loadWorkspace, saveWorkspace, type LoadedWorkspace } from "./db";
import { fanout } from "./notify";
import { reducer, type Action } from "./reducer";
import type { Workspace } from "./types";

export async function readStore(): Promise<LoadedWorkspace | NextResponse> {
  const loaded = await loadWorkspace();
  if (loaded.persistence === "local") {
    return NextResponse.json(
      { error: "외부 API는 Postgres 또는 로컬 SQLite가 필요해요. 화면은 브라우저 저장으로 동작해요." },
      { status: 409 },
    );
  }
  return loaded;
}

export function isResponse(value: LoadedWorkspace | NextResponse): value is NextResponse {
  return value instanceof NextResponse;
}

export async function writeStore(loaded: LoadedWorkspace, action: Action, notice?: { type: string; text: string; data?: unknown }) {
  const next = reducer(loaded.state, action);
  const saved = await saveWorkspace(loaded.version, next);
  if (!saved.ok) return NextResponse.json({ error: "다른 저장과 겹쳤어요. 다시 시도해 주세요.", state: saved.state }, { status: 409 });
  if (notice) await fanout(notice);
  return { state: next as Workspace, version: saved.version };
}
