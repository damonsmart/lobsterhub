import { NextRequest, NextResponse } from "next/server";
import { requireAuth } from "@/lib/auth-middleware";
import { getConversationList } from "@/lib/chat-db";

export async function GET(req: NextRequest) {
  const auth = await requireAuth(req);
  if (auth instanceof NextResponse) return auth;

  const limit = Number(req.nextUrl.searchParams.get("limit")) || 20;
  const conversations = getConversationList(auth.userId, limit);
  return NextResponse.json({ conversations });
}
