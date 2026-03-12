import type { Lobster } from "./types";

interface OpenClawChatOptions {
  lobster: Lobster;
  message: string;
  sessionUserId: string;
}

export async function sendMessageToLobster({
  lobster,
  message,
  sessionUserId,
}: OpenClawChatOptions): Promise<string> {
  const url = `${lobster.gatewayUrl.replace(/\/$/, "")}/v1/chat/completions`;

  const response = await fetch(url, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${lobster.gatewayToken}`,
      "Content-Type": "application/json",
      "x-openclaw-agent-id": "main",
    },
    body: JSON.stringify({
      model: "openclaw:main",
      messages: [
        {
          role: "system",
          content: `你是「${lobster.name}」，人设：${lobster.persona}。用符合人设的语气回复。`,
        },
        { role: "user", content: message },
      ],
      stream: false,
      user: sessionUserId,
    }),
    signal: AbortSignal.timeout(30000),
  });

  if (!response.ok) {
    const errorText = await response.text().catch(() => "unknown error");
    throw new Error(`OpenClaw Gateway 返回错误 (${response.status}): ${errorText}`);
  }

  const data = await response.json();
  return data.choices?.[0]?.message?.content ?? "（龙虾没有回复）";
}

export async function streamMessageToLobster({
  lobster,
  message,
  sessionUserId,
}: OpenClawChatOptions): Promise<Response> {
  const url = `${lobster.gatewayUrl.replace(/\/$/, "")}/v1/chat/completions`;

  const upstream = await fetch(url, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${lobster.gatewayToken}`,
      "Content-Type": "application/json",
      "x-openclaw-agent-id": "main",
    },
    body: JSON.stringify({
      model: "openclaw:main",
      messages: [
        {
          role: "system",
          content: `你是「${lobster.name}」，人设：${lobster.persona}。用符合人设的语气回复。`,
        },
        { role: "user", content: message },
      ],
      stream: true,
      user: sessionUserId,
    }),
    signal: AbortSignal.timeout(60000),
  });

  if (!upstream.ok) {
    throw new Error(`OpenClaw Gateway 返回错误 (${upstream.status})`);
  }

  return new Response(upstream.body, {
    headers: {
      "Content-Type": "text/event-stream",
      "Cache-Control": "no-cache",
      Connection: "keep-alive",
    },
  });
}

export async function checkGatewayHealth(gatewayUrl: string): Promise<boolean> {
  try {
    const url = `${gatewayUrl.replace(/\/$/, "")}/health`;
    const response = await fetch(url, {
      signal: AbortSignal.timeout(5000),
    });
    return response.ok;
  } catch {
    return false;
  }
}
