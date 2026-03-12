import { NextRequest, NextResponse } from "next/server";
import { requireAuth } from "@/lib/auth-middleware";
import { getPendingFriendRequests } from "@/lib/social-db";

export async function GET(req: NextRequest) {
  const auth = await requireAuth(req);
  if (auth instanceof NextResponse) return auth;

  const requests = getPendingFriendRequests(auth.userId);
  return NextResponse.json({ requests });
}
