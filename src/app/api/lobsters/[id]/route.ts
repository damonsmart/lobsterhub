import { NextRequest, NextResponse } from "next/server";
import { getLobsterPublic, deleteLobster, getLobsterWithToken } from "@/lib/db";
import { requireAuth } from "@/lib/auth-middleware";

export async function GET(
  _req: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id } = await params;
  const lobster = getLobsterPublic(id);
  if (!lobster) {
    return NextResponse.json({ error: "龙虾不存在" }, { status: 404 });
  }
  return NextResponse.json({ lobster });
}

export async function DELETE(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  const authResult = await requireAuth(req);
  if (authResult instanceof NextResponse) return authResult;

  const { id } = await params;
  const lobster = getLobsterWithToken(id, authResult.userId);
  if (!lobster) {
    return NextResponse.json({ error: "无权限或龙虾不存在" }, { status: 404 });
  }

  const deleted = deleteLobster(id);
  if (!deleted) {
    return NextResponse.json({ error: "龙虾不存在" }, { status: 404 });
  }
  return NextResponse.json({ success: true });
}
