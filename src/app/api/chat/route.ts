import { NextResponse } from "next/server";
import { getLobsterPublic, updateLastSeen } from "@/lib/db";
import type { ChatRequest } from "@/lib/types";

const RELAY_HTTP_URL = process.env.RELAY_HTTP_URL || "http://localhost:3003";

export async function POST(req: Request) {
  const body = (await req.json()) as ChatRequest;

  if (!body.lobsterId || !body.message) {
    return NextResponse.json(
      { error: "缺少 lobsterId 或 message" },
      { status: 400 },
    );
  }

  const lobster = getLobsterPublic(body.lobsterId);
  if (!lobster) {
    return NextResponse.json({ error: "龙虾不存在" }, { status: 404 });
  }

  try {
    const relayResponse = await fetch(`${RELAY_HTTP_URL}/chat`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        lobsterId: body.lobsterId,
        message: body.message,
        sessionUserId: body.sessionUserId || `lobsterhub-anon-${Date.now()}`,
      }),
      signal: AbortSignal.timeout(65000),
    });

    const data = await relayResponse.json();

    if (!relayResponse.ok) {
      return NextResponse.json(
        { error: data.error || "中继服务器错误" },
        { status: relayResponse.status },
      );
    }

    updateLastSeen(body.lobsterId);

    return NextResponse.json({
      reply: data.reply,
      lobsterId: body.lobsterId,
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : "未知错误";
    return NextResponse.json(
      { error: `与龙虾通信失败: ${message}` },
      { status: 502 },
    );
  }
}
