import { NextResponse } from "next/server";
import { createIssuesDatabase } from "@/lib/notion";

export const dynamic = "force-dynamic";

export async function POST(req: Request) {
  const body = await req.json().catch(() => ({}));
  const parent = String(body.parentPageId || process.env.NOTION_PARENT_PAGE_ID || "");
  try {
    const created = await createIssuesDatabase(parent);
    return NextResponse.json({ databaseId: created.id, url: created.url });
  } catch (error) {
    return NextResponse.json({ error: error instanceof Error ? error.message : "스키마를 만들지 못했어요." }, { status: 400 });
  }
}
