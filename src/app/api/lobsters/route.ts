import { NextRequest, NextResponse } from "next/server";
import { listLobsters, createLobster } from "@/lib/db";
import { requireAuth } from "@/lib/auth-middleware";

export async function GET() {
  const lobsters = listLobsters();
  return NextResponse.json({ lobsters });
}

export async function POST(req: NextRequest) {
  const authResult = await requireAuth(req);
  if (authResult instanceof NextResponse) return authResult;

  const body = await req.json();
  const name = typeof body.name === "string" ? body.name.trim() : "";
  if (!name) {
    return NextResponse.json({ error: "name is required" }, { status: 400 });
  }

  const lobster = createLobster({
    name,
    persona: typeof body.persona === "string" ? body.persona : "",
    tags: [],
    ownerName: authResult.username,
    ownerLocation: typeof body.ownerLocation === "string" ? body.ownerLocation : "",
    avatarEmoji: typeof body.avatarEmoji === "string" && body.avatarEmoji.length > 0 ? body.avatarEmoji : "🦞",
    ownerUserId: authResult.userId,
  });

  return NextResponse.json({ lobster }, { status: 201 });
}
