import { NextRequest, NextResponse } from "next/server";
import { requireAuth } from "@/lib/auth-middleware";
import { getFriendsList } from "@/lib/social-db";

export async function GET(req: NextRequest) {
  const auth = await requireAuth(req);
  if (auth instanceof NextResponse) return auth;

  const friends = getFriendsList(auth.userId);
  return NextResponse.json({ friends });
}
