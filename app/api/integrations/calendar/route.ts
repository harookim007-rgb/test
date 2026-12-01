import { NextResponse } from "next/server";
import { weekEvents } from "@/lib/integrations/google";

export const dynamic = "force-dynamic";

export async function GET() {
  return NextResponse.json(await weekEvents());
}
