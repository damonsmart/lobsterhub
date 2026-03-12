import { NextRequest, NextResponse } from "next/server";
import { requireAuth } from "@/lib/auth-middleware";
import { joinChannel, joinChannelByCode } from "@/lib/social-db";

export async function POST(req: NextRequest) {
  const auth = await requireAuth(req);
  if (auth instanceof NextResponse) return auth;

  const body = await req.json();
  const { channelId, code } = body;
  if (!channelId && !code) return NextResponse.json({ error: "缺少频道ID或频道码" }, { status: 400 });

  if (code) {
    const result = joinChannelByCode(code, auth.userId);
    if ("error" in result) return NextResponse.json(result, { status: 400 });
    return NextResponse.json(result);
  }

  const result = joinChannel(channelId, auth.userId);
  if ("error" in result) return NextResponse.json(result, { status: 400 });

  return NextResponse.json(result);
}
