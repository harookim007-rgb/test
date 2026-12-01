import { NextResponse } from "next/server";
import { labeledThreads } from "@/lib/integrations/google";

export const dynamic = "force-dynamic";

export async function GET() {
  return NextResponse.json(await labeledThreads());
}
