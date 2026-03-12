import { NextRequest, NextResponse } from "next/server";
import { requireAuth } from "@/lib/auth-middleware";
import { getChannelMessages, addChannelMessage } from "@/lib/social-db";
import { getUserById } from "@/lib/auth-db";

export async function GET(req: NextRequest) {
  const auth = await requireAuth(req);
  if (auth instanceof NextResponse) return auth;

  const channelId = req.nextUrl.searchParams.get("channelId");
  if (!channelId) return NextResponse.json({ error: "缺少频道ID" }, { status: 400 });

  const limit = Number(req.nextUrl.searchParams.get("limit")) || 50;
  const before = req.nextUrl.searchParams.get("before") || undefined;

  const messages = getChannelMessages(channelId, limit, before);
  return NextResponse.json({ messages });
}

export async function POST(req: NextRequest) {
  const auth = await requireAuth(req);
  if (auth instanceof NextResponse) return auth;

  const body = await req.json();
  const { channelId, content } = body;

  if (!channelId || !content) {
    return NextResponse.json({ error: "缺少频道ID或消息内容" }, { status: 400 });
  }

  const user = getUserById(auth.userId);
  if (!user) return NextResponse.json({ error: "用户不存在" }, { status: 401 });

  const message = addChannelMessage(channelId, auth.userId, user.nickname, user.avatarEmoji, content);
  return NextResponse.json({ message }, { status: 201 });
}
