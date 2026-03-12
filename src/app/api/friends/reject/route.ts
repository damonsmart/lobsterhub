import { NextRequest, NextResponse } from "next/server";
import { requireAuth } from "@/lib/auth-middleware";
import { rejectFriendRequest } from "@/lib/social-db";

export async function POST(req: NextRequest) {
  const auth = await requireAuth(req);
  if (auth instanceof NextResponse) return auth;

  const body = await req.json();
  const { requestId } = body;
  if (!requestId) return NextResponse.json({ error: "缺少请求ID" }, { status: 400 });

  const result = rejectFriendRequest(requestId, auth.userId);
  if ("error" in result) return NextResponse.json(result, { status: 400 });

  return NextResponse.json(result);
}
