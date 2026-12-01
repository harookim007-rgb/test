import { NextResponse } from "next/server";
import { notionConfigured } from "@/lib/notion";

export const dynamic = "force-dynamic";

export async function GET() {
  return NextResponse.json(notionConfigured());
}
