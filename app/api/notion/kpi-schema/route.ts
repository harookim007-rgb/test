import { NextResponse } from "next/server";
import { createKpiDatabases } from "@/lib/notion-kpi";

export const dynamic = "force-dynamic";

export async function POST(req: Request) {
  const body = await req.json().catch(() => ({}));
  const parent = String(body.parentPageId || process.env.NOTION_PARENT_PAGE_ID || "");
  try {
    return NextResponse.json(await createKpiDatabases(parent));
  } catch (error) {
    return NextResponse.json({ error: error instanceof Error ? error.message : "KPI 스키마를 만들지 못했어요." }, { status: 400 });
  }
}
