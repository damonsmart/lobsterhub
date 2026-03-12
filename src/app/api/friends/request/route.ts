import { NextRequest, NextResponse } from "next/server";
import { requireAuth } from "@/lib/auth-middleware";
import { sendFriendRequest } from "@/lib/social-db";
import { getUserByUsername } from "@/lib/auth-db";

export async function POST(req: NextRequest) {
  const auth = await requireAuth(req);
  if (auth instanceof NextResponse) return auth;

  const body = await req.json();
  let targetUserId = body.toUserId as string | undefined;

  if (!targetUserId && body.toUsername) {
    const targetUser = getUserByUsername(body.toUsername as string);
    if (!targetUser) return NextResponse.json({ error: "用户不存在" }, { status: 404 });
    targetUserId = targetUser.id;
  }

  if (!targetUserId) return NextResponse.json({ error: "缺少目标用户" }, { status: 400 });

  const result = sendFriendRequest(auth.userId, targetUserId);
  if ("error" in result) return NextResponse.json(result, { status: 400 });

  return NextResponse.json(result, { status: 201 });
}
