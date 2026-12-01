import { NextResponse } from "next/server";
import { authorizeApi } from "@/lib/api-auth";
import { isResponse, readStore } from "@/lib/v1-store";

export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  const denied = authorizeApi(req);
  if (denied) return denied;
  const loaded = await readStore();
  if (isResponse(loaded)) return loaded;
  const members = loaded.state.people
    .filter((person) => person.kind === "human")
    .map((person) => ({ id: person.id, name: person.name, role: person.role, focus: person.focus, teamId: person.teamId }));
  return NextResponse.json({ members });
}
