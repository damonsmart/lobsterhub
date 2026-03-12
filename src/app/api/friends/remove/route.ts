import { NextRequest, NextResponse } from "next/server";
import { requireAuth } from "@/lib/auth-middleware";
import { removeFriend } from "@/lib/social-db";

export async function POST(req: NextRequest) {
  const auth = await requireAuth(req);
  if (auth instanceof NextResponse) return auth;

  const body = await req.json();
  const { friendUserId } = body;
  if (!friendUserId) return NextResponse.json({ error: "缺少好友用户ID" }, { status: 400 });

  const result = removeFriend(auth.userId, friendUserId);
  if ("error" in result) return NextResponse.json(result, { status: 400 });

  return NextResponse.json(result);
}
