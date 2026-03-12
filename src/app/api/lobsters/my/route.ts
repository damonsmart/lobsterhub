import { NextRequest, NextResponse } from "next/server";
import { requireAuth } from "@/lib/auth-middleware";
import { getLobstersByOwner } from "@/lib/db";

export async function GET(req: NextRequest) {
  const authResult = await requireAuth(req);
  if (authResult instanceof NextResponse) return authResult;

  const lobsters = getLobstersByOwner(authResult.userId);
  return NextResponse.json({ lobsters });
}
