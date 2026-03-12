import { NextRequest, NextResponse } from "next/server";
import { requireAuth } from "@/lib/auth-middleware";
import { pairLobster } from "@/lib/db";

export async function POST(req: NextRequest) {
  const authResult = await requireAuth(req);
  if (authResult instanceof NextResponse) return authResult;

  const body = await req.json();
  const code = typeof body.code === "string" ? body.code.trim().toUpperCase() : "";

  if (!code || code.length !== 6) {
    return NextResponse.json({ error: "请输入6位配对码" }, { status: 400 });
  }

  const lobster = pairLobster(code, authResult.userId, authResult.username);
  if (!lobster) {
    return NextResponse.json({ error: "配对码无效或已被使用" }, { status: 404 });
  }

  return NextResponse.json({ lobster: { id: lobster.id, name: lobster.name, avatarEmoji: lobster.avatarEmoji } });
}
