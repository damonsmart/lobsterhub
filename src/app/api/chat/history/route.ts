import { NextRequest, NextResponse } from "next/server";
import { requireAuth } from "@/lib/auth-middleware";
import { getChatHistory } from "@/lib/chat-db";

export async function GET(req: NextRequest) {
  const auth = await requireAuth(req);
  if (auth instanceof NextResponse) return auth;

  const targetId = req.nextUrl.searchParams.get("targetId");
  if (!targetId) {
    return NextResponse.json({ error: "缺少 targetId" }, { status: 400 });
  }

  const limit = Number(req.nextUrl.searchParams.get("limit")) || 50;
  const messages = getChatHistory(auth.userId, targetId, limit);
  return NextResponse.json({ messages });
}
