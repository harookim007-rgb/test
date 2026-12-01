import { NextResponse } from "next/server";
import { integrationStatus } from "@/lib/integrations";
import { aiEnabled } from "@/lib/assistant";

export const dynamic = "force-dynamic";

export async function GET() {
  return NextResponse.json({
    providers: integrationStatus(),
    ai: aiEnabled(),
    api: Boolean(process.env.ARK_API_KEY),
    webhook: Boolean(process.env.WEBHOOK_URL),
  });
}
