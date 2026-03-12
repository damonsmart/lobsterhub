import { NextRequest, NextResponse } from "next/server";
import { requireAuth } from "@/lib/auth-middleware";
import { createChannel } from "@/lib/social-db";

export async function POST(req: NextRequest) {
  const auth = await requireAuth(req);
  if (auth instanceof NextResponse) return auth;

  const body = await req.json();
  const { name, description, type, avatarEmoji } = body;

  if (!name || name.length < 2 || name.length > 30) {
    return NextResponse.json({ error: "频道名称长度需要 2-30 个字符" }, { status: 400 });
  }

  const channel = createChannel(
    name,
    description || "",
    type === "private" ? "private" : "public",
    auth.userId,
    avatarEmoji
  );

  return NextResponse.json({ channel }, { status: 201 });
}
