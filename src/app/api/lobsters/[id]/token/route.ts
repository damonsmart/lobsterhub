import { NextRequest, NextResponse } from "next/server";
import { requireAuth } from "@/lib/auth-middleware";
import { getLobsterWithToken, refreshBridgeToken } from "@/lib/db";

const RELAY_URL = "wss://lobster.meta91pron.com/relay/ws";
const INSTALL_COMMAND = "openclaw plugins install @donnyhan/lobsterhub";

export async function GET(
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

  return NextResponse.json({
    bridgeToken: lobster.bridgeToken,
    bridgeCommand: `npx lobsterhub-bridge ${id} ${lobster.bridgeToken} ${RELAY_URL}`,
    installCommand: INSTALL_COMMAND,
  });
}

export async function POST(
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

  const bridgeToken = refreshBridgeToken(id, authResult.userId);
  if (!bridgeToken) {
    return NextResponse.json({ error: "刷新 token 失败" }, { status: 400 });
  }

  return NextResponse.json({
    bridgeToken,
    bridgeCommand: `npx lobsterhub-bridge ${id} ${bridgeToken} ${RELAY_URL}`,
  });
}
