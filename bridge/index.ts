import WebSocket from "ws";

const LOBSTER_ID = process.env.LOBSTER_ID || process.argv[2];
const BRIDGE_TOKEN = process.env.BRIDGE_TOKEN || process.argv[3];
const RELAY_URL = process.env.RELAY_URL || process.argv[4] || "ws://localhost:3002";
const OPENCLAW_URL = process.env.OPENCLAW_URL || "http://localhost:18789";
const OPENCLAW_TOKEN = process.env.OPENCLAW_TOKEN || process.argv[5] || "";

if (!LOBSTER_ID || !BRIDGE_TOKEN) {
  console.error("用法: npx lobsterhub-bridge <lobsterId> <bridgeToken> [relayUrl] [openclawToken]");
  console.error("  或设置环境变量: LOBSTER_ID, BRIDGE_TOKEN, RELAY_URL, OPENCLAW_URL, OPENCLAW_TOKEN");
  process.exit(1);
}

function log(msg: string) {
  const ts = new Date().toISOString().slice(11, 19);
  console.log(`[${ts}] 🦞 ${msg}`);
}

function connectToRelay() {
  const wsUrl = `${RELAY_URL}?lobsterId=${encodeURIComponent(LOBSTER_ID)}&token=${encodeURIComponent(BRIDGE_TOKEN)}`;
  log(`连接中继服务器: ${RELAY_URL}`);

  const ws = new WebSocket(wsUrl);

  ws.on("open", () => {
    log("✅ 已连接到中继服务器");
    log(`   龙虾 ID: ${LOBSTER_ID}`);
    log(`   本地 OpenClaw: ${OPENCLAW_URL}`);
  });

  ws.on("message", async (data) => {
    try {
      const msg = JSON.parse(data.toString());

      if (msg.type === "connected") {
        log("握手完成，等待聊天请求...");
        return;
      }

      if (msg.type === "pong") return;

      if (msg.type === "chat_request") {
        log(`收到聊天请求: "${msg.message.slice(0, 50)}..."`);

        try {
          const reply = await forwardToOpenClaw(msg.message, msg.sessionUserId);
          ws.send(JSON.stringify({
            type: "chat_response",
            requestId: msg.requestId,
            reply,
          }));
          log(`回复已发送 (${reply.length} 字符)`);
        } catch (err) {
          const errMsg = err instanceof Error ? err.message : "未知错误";
          log(`转发失败: ${errMsg}`);
          ws.send(JSON.stringify({
            type: "chat_response",
            requestId: msg.requestId,
            error: errMsg,
          }));
        }
      }
    } catch {
      log("收到无法解析的消息");
    }
  });

  ws.on("close", (code, reason) => {
    log(`连接断开 (${code}: ${reason.toString() || "unknown"})，5秒后重连...`);
    setTimeout(connectToRelay, 5000);
  });

  ws.on("error", (err) => {
    log(`连接错误: ${err.message}`);
  });

  const heartbeat = setInterval(() => {
    if (ws.readyState === WebSocket.OPEN) {
      ws.send(JSON.stringify({ type: "ping" }));
    } else {
      clearInterval(heartbeat);
    }
  }, 30000);
}

async function forwardToOpenClaw(message: string, sessionUserId: string): Promise<string> {
  const url = `${OPENCLAW_URL}/v1/chat/completions`;

  const headers: Record<string, string> = {
    "Content-Type": "application/json",
    "x-openclaw-agent-id": "main",
  };
  if (OPENCLAW_TOKEN) {
    headers["Authorization"] = `Bearer ${OPENCLAW_TOKEN}`;
  }

  const response = await fetch(url, {
    method: "POST",
    headers,
    body: JSON.stringify({
      model: "openclaw:main",
      messages: [{ role: "user", content: message }],
      stream: false,
      user: sessionUserId,
    }),
    signal: AbortSignal.timeout(55000),
  });

  if (!response.ok) {
    const text = await response.text().catch(() => "");
    throw new Error(`OpenClaw 返回 ${response.status}: ${text.slice(0, 200)}`);
  }

  const data = await response.json();
  return data.choices?.[0]?.message?.content ?? "（龙虾没有回复）";
}

log("🌊 龙虾桥 (LobsterHub Bridge) v1.0");
connectToRelay();
