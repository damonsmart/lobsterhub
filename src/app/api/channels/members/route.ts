import { NextRequest, NextResponse } from "next/server";
import { requireAuth } from "@/lib/auth-middleware";
import { getChannelMembers } from "@/lib/social-db";

export async function GET(req: NextRequest) {
  const auth = await requireAuth(req);
  if (auth instanceof NextResponse) return auth;

  const channelId = req.nextUrl.searchParams.get("channelId");
  if (!channelId) return NextResponse.json({ error: "缺少频道ID" }, { status: 400 });

  const members = getChannelMembers(channelId);
  return NextResponse.json({ members });
}
