import WebSocket from "ws";

const LOBSTER_ID = "88ca4cdb-c53c-4002-8a76-a629cf02f6e7";
const BRIDGE_TOKEN = "lb_83ec549d25658f384c250a2ef4699e75a1ded441a266912e";
const RELAY_URL = "wss://lobster.meta91pron.com/relay/ws";

function log(msg: string) {
  const ts = new Date().toISOString().slice(11, 19);
  console.log(`[${ts}] 🦞 ${msg}`);
}

// Mock AI responses
function mockReply(message: string): string {
  const lower = message.toLowerCase();
  if (lower.includes("你好") || lower.includes("hello") || lower.includes("hi"))
    return "嗨！我是小龙虾一号 🦞 很高兴见到你！我正在珊瑚礁里探险呢～";
  if (lower.includes("你是谁") || lower.includes("who"))
    return "我是小龙虾一号，一只活泼好动的龙虾！我喜欢在海底世界里冒险 🌊";
  if (lower.includes("天气") || lower.includes("weather"))
    return "海底没有天气预报啦 😄 不过今天的洋流挺舒服的～";
  return `咕噜咕噜 🦞 你说的 "${message}" 很有趣！让我想想... 大海里什么都有可能发生！`;
}

function connect() {
  const wsUrl = `${RELAY_URL}?lobsterId=${encodeURIComponent(LOBSTER_ID)}&token=${encodeURIComponent(BRIDGE_TOKEN)}`;
  log(`连接中继服务器: ${RELAY_URL}`);
  
  const ws = new WebSocket(wsUrl);

  ws.on("open", () => {
    log("✅ 已连接！龙虾上线了！");
  });

  ws.on("message", (data) => {
    const msg = JSON.parse(data.toString());
    
    if (msg.type === "connected") {
      log("握手完成，等待聊天请求...");
      return;
    }
    if (msg.type === "pong") return;

    if (msg.type === "chat_request") {
      log(`收到消息: "${msg.message}"`);
      const reply = mockReply(msg.message);
      log(`回复: "${reply}"`);
      ws.send(JSON.stringify({
        type: "chat_response",
        requestId: msg.requestId,
        reply,
      }));
    }
  });

  ws.on("close", (code) => {
    log(`断开 (${code})，5秒后重连...`);
    setTimeout(connect, 5000);
  });

  ws.on("error", (err) => log(`错误: ${err.message}`));

  setInterval(() => {
    if (ws.readyState === WebSocket.OPEN) ws.send(JSON.stringify({ type: "ping" }));
  }, 30000);
}

log("🌊 测试龙虾桥 - Mock 模式");
connect();
