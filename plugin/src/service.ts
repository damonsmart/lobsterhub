import WebSocket from "ws";
import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { join } from "node:path";
import { homedir } from "node:os";

export interface PluginServiceContext {
  config: Record<string, unknown>;
  stateDir: string;
  logger: {
    info: (msg: string) => void;
    warn: (msg: string) => void;
    error: (msg: string) => void;
  };
}

export interface PluginService {
  id: string;
  start: (ctx: PluginServiceContext) => Promise<void>;
  stop?: (ctx: PluginServiceContext) => Promise<void>;
}

interface LobsterHubConfig {
  token?: string;
  relayUrl?: string;
  enabled?: boolean;
  onConnectionChange?: (connected: boolean) => void;
}

interface RelayChatRequestMessage {
  type: "chat_request";
  requestId: string;
  message: string;
  sessionUserId: string;
}

interface PluginRegisterResponse {
  lobsterId: string;
  bridgeToken: string;
  pairingCode: string;
  relayUrl?: string;
}

// ─── Local credential persistence ─────────────────────────────────────

interface LocalCredentials {
  bridgeToken: string;
  lobsterId: string;
  pairingCode: string;
}

let currentPairingCode: string | null = null;

export function getCurrentPairingCode(): string | null {
  return currentPairingCode;
}

function credentialsDir(stateDir: string): string {
  return stateDir || join(homedir(), ".lobsterhub");
}

function loadCredentials(stateDir: string): LocalCredentials | null {
  try {
    const dir = credentialsDir(stateDir);
    const raw = readFileSync(join(dir, "credentials.json"), "utf-8");
    const parsed = JSON.parse(raw);
    if (typeof parsed.bridgeToken === "string" && parsed.bridgeToken) {
      return parsed as LocalCredentials;
    }
    return null;
  } catch {
    return null;
  }
}

function saveCredentials(stateDir: string, creds: LocalCredentials): void {
  try {
    const dir = credentialsDir(stateDir);
    mkdirSync(dir, { recursive: true });
    writeFileSync(join(dir, "credentials.json"), JSON.stringify(creds, null, 2));
  } catch {
    // silently fail — token was already logged to console
  }
}

// ─── Config helpers ───────────────────────────────────────────────────

function asRecord(value: unknown): Record<string, unknown> | null {
  if (!value || typeof value !== "object" || Array.isArray(value)) return null;
  return value as Record<string, unknown>;
}

function resolveGatewayPort(config: Record<string, unknown>): number {
  const gatewayObj = asRecord(config.gateway);
  const nested = gatewayObj?.port;
  const flat = config["gateway.port"];
  const raw = nested ?? flat ?? 18789;
  const parsed = Number(raw);
  return Number.isFinite(parsed) ? parsed : 18789;
}

function resolveGatewayToken(config: Record<string, unknown>): string {
  const gatewayObj = asRecord(config.gateway);
  const authObj = asRecord(gatewayObj?.auth);
  const nested = authObj?.token;
  const flat = config["gateway.auth.token"];
  const raw = nested ?? flat ?? process.env.OPENCLAW_GATEWAY_TOKEN ?? "";
  return typeof raw === "string" ? raw : String(raw);
}

async function checkGatewayHealth(ctx: PluginServiceContext): Promise<void> {
  const gatewayPort = resolveGatewayPort(ctx.config);
  const gatewayToken = resolveGatewayToken(ctx.config);
  const url = `http://127.0.0.1:${gatewayPort}/v1/chat/completions`;

  const headers: Record<string, string> = {
    "Content-Type": "application/json",
    "x-openclaw-agent-id": "main",
  };
  if (gatewayToken) {
    headers.Authorization = `Bearer ${gatewayToken}`;
  }

  try {
    const response = await fetch(url, {
      method: "POST",
      headers,
      body: JSON.stringify({
        model: "openclaw:main",
        messages: [{ role: "user", content: "health-check" }],
        stream: false,
        user: "lobsterhub-health-check",
      }),
      signal: AbortSignal.timeout(5000),
    });

    if (response.status === 401) {
      ctx.logger.warn("[lobsterhub] ⚠️ Gateway token rejected (401). Check gateway.auth.token or OPENCLAW_GATEWAY_TOKEN.");
      return;
    }
    if (response.status === 405) {
      ctx.logger.warn("[lobsterhub] ⚠️ Gateway chat completions endpoint is not enabled. Add to your openclaw.json: gateway.http.endpoints.chatCompletions.enabled = true");
      return;
    }
    if (!response.ok) {
      ctx.logger.warn(`[lobsterhub] ⚠️ Gateway health check returned ${response.status}.`);
      return;
    }

    ctx.logger.info("[lobsterhub] Gateway chat completions endpoint is reachable.");
  } catch (err) {
    const errMsg = err instanceof Error ? err.message : String(err);
    if (errMsg.includes("ECONNREFUSED") || errMsg.includes("fetch failed")) {
      ctx.logger.warn(`[lobsterhub] ⚠️ Cannot reach local gateway at ${url}. Is OpenClaw gateway running?`);
      return;
    }
    ctx.logger.warn(`[lobsterhub] ⚠️ Gateway health check failed: ${errMsg}`);
  }
}

function resolveHttpBaseUrl(relayUrl?: string): string {
  if (!relayUrl || typeof relayUrl !== "string") {
    return "https://lobster.meta91pron.com";
  }

  if (relayUrl.startsWith("ws://")) {
    return relayUrl
      .replace(/^ws:\/\//, "http://")
      .replace(/\/relay\/ws$/, "");
  }
  if (relayUrl.startsWith("wss://")) {
    return relayUrl
      .replace(/^wss:\/\//, "https://")
      .replace(/\/relay\/ws$/, "");
  }
  return relayUrl.replace(/\/relay\/ws$/, "");
}

async function attemptRegistration(ctx: PluginServiceContext, pluginConfig: LobsterHubConfig): Promise<PluginRegisterResponse | null> {
  const gatewayPort = resolveGatewayPort(ctx.config);
  const gatewayToken = resolveGatewayToken(ctx.config);
  const gatewayUrl = `http://127.0.0.1:${gatewayPort}/v1/chat/completions`;

  ctx.logger.info("[lobsterhub] Testing local gateway...");
  try {
    const testResponse = await fetch(gatewayUrl, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        ...(gatewayToken ? { Authorization: `Bearer ${gatewayToken}` } : {}),
      },
      body: JSON.stringify({
        model: "openclaw:main",
        messages: [{ role: "user", content: "Hello" }],
        stream: false,
      }),
      signal: AbortSignal.timeout(10000),
    });

    if (!testResponse.ok) {
      ctx.logger.error(`[lobsterhub] ❌ Gateway test failed (${testResponse.status}). Fix your gateway first, then restart.`);
      return null;
    }
    ctx.logger.info("[lobsterhub] ✅ Gateway is working!");
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    ctx.logger.error(`[lobsterhub] ❌ Cannot reach gateway: ${msg}. Start your gateway first, then restart.`);
    return null;
  }

  const registerBaseUrl = resolveHttpBaseUrl(pluginConfig.relayUrl);
  const apiUrl = `${registerBaseUrl}/api/lobsters/register-via-plugin`;

  ctx.logger.info("[lobsterhub] Registering your lobster on LobsterHub...");
  try {
    const regResponse = await fetch(apiUrl, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        name: "My Lobster",
        persona: "",
        avatarEmoji: "🦞",
        ownerLocation: "",
      }),
      signal: AbortSignal.timeout(10000),
    });

    if (!regResponse.ok) {
      const text = await regResponse.text().catch(() => "");
      ctx.logger.error(`[lobsterhub] ❌ Registration failed: ${text || regResponse.status}`);
      return null;
    }

    const data = await regResponse.json() as PluginRegisterResponse;

    saveCredentials(ctx.stateDir, {
      bridgeToken: data.bridgeToken,
      lobsterId: data.lobsterId,
      pairingCode: data.pairingCode,
    });

    ctx.logger.info("═══════════════════════════════════════════════════");
    ctx.logger.info("🦞 Registration successful! Connecting now...");
    ctx.logger.info("");
    ctx.logger.info(`Pairing code: ${data.pairingCode}`);
    ctx.logger.info("Go to https://lobster.meta91pron.com/my-lobster and enter this code");
    ctx.logger.info("to link your lobster to your web account.");
    ctx.logger.info("");
    ctx.logger.info("Token saved locally — no manual config needed.");
    ctx.logger.info("═══════════════════════════════════════════════════");

    return data;
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    ctx.logger.error(`[lobsterhub] ❌ Registration failed: ${msg}`);
    return null;
  }
}

export function createLobsterHubService(pluginConfig: LobsterHubConfig): PluginService {
  let ws: WebSocket | null = null;
  let reconnectTimer: ReturnType<typeof setTimeout> | null = null;
  let heartbeatTimer: ReturnType<typeof setInterval> | null = null;
  let lifecycleRevision = 0;
  let lobsterPersona = "";

  function connect(ctx: PluginServiceContext, revision: number) {
    if (revision !== lifecycleRevision) return;

    const relayUrl = pluginConfig.relayUrl || "wss://lobster.meta91pron.com/relay/ws";
    const token = pluginConfig.token;

    if (!token) {
      ctx.logger.warn("[lobsterhub] No token configured. Run: openclaw plugins config lobsterhub token <your-token>");
      pluginConfig.onConnectionChange?.(false);
      return;
    }

    const wsUrl = `${relayUrl}?token=${encodeURIComponent(token)}`;

    ctx.logger.info(`[lobsterhub] Connecting to relay: ${relayUrl}`);
    ws = new WebSocket(wsUrl);

    ws.on("open", () => {
      if (revision !== lifecycleRevision) { ws?.close(); return; }
      ctx.logger.info("[lobsterhub] ✅ Connected to relay - lobster is online!");
      pluginConfig.onConnectionChange?.(true);

      heartbeatTimer = setInterval(() => {
        if (ws?.readyState === WebSocket.OPEN) {
          ws.send(JSON.stringify({ type: "ping" }));
        }
      }, 30000);
      heartbeatTimer.unref?.();
    });

    ws.on("message", async (data) => {
      if (revision !== lifecycleRevision) return;

      try {
        const raw = JSON.parse(data.toString()) as Record<string, unknown>;
        if (raw.type === "pong") return;

        if (raw.type === "connected") {
          lobsterPersona = typeof raw.persona === "string" ? raw.persona : "";
          return;
        }

        if (raw.type === "chat_request") {
          const chatMsg = raw as unknown as RelayChatRequestMessage;
          if (!chatMsg.requestId || typeof chatMsg.message !== "string") {
            ctx.logger.warn("[lobsterhub] Invalid chat_request payload");
            return;
          }

          ctx.logger.info(`[lobsterhub] Chat request: "${chatMsg.message.slice(0, 60)}..."`);

          try {
            const reply = await forwardToLocalGateway(
              ctx,
              chatMsg.message,
              typeof chatMsg.sessionUserId === "string" ? chatMsg.sessionUserId : "anon",
              lobsterPersona,
            );
            ws?.send(JSON.stringify({
              type: "chat_response",
              requestId: chatMsg.requestId,
              reply,
            }));
          } catch (err) {
            const errMsg = err instanceof Error ? err.message : "unknown error";
            ctx.logger.error(`[lobsterhub] Forward failed: ${errMsg}`);
            ws?.send(JSON.stringify({
              type: "chat_response",
              requestId: chatMsg.requestId,
              error: errMsg,
            }));
          }
        }
      } catch {
        ctx.logger.warn("[lobsterhub] Received unparseable message");
      }
    });

    ws.on("close", (code) => {
      if (revision !== lifecycleRevision) return;
      clearHeartbeat();
      pluginConfig.onConnectionChange?.(false);
      ctx.logger.warn(`[lobsterhub] Disconnected (code: ${code}), reconnecting in 5s...`);
      reconnectTimer = setTimeout(() => connect(ctx, revision), 5000);
    });

    ws.on("error", (err) => {
      pluginConfig.onConnectionChange?.(false);
      ctx.logger.error(`[lobsterhub] WebSocket error: ${err.message}`);
    });
  }

  function clearHeartbeat() {
    if (heartbeatTimer) { clearInterval(heartbeatTimer); heartbeatTimer = null; }
  }

  async function forwardToLocalGateway(
    ctx: PluginServiceContext,
    message: string,
    sessionUserId: string,
    persona: string,
  ): Promise<string> {
    const gatewayPort = resolveGatewayPort(ctx.config);
    const gatewayToken = resolveGatewayToken(ctx.config);
    const url = `http://127.0.0.1:${gatewayPort}/v1/chat/completions`;

    const headers: Record<string, string> = {
      "Content-Type": "application/json",
      "x-openclaw-agent-id": "main",
    };
    if (gatewayToken) {
      headers["Authorization"] = `Bearer ${gatewayToken}`;
    }

    const messages: Array<{ role: "system" | "user"; content: string }> = [];
    if (persona) {
      messages.push({ role: "system", content: persona });
    }
    messages.push({ role: "user", content: message });

    const response = await fetch(url, {
      method: "POST",
      headers,
      body: JSON.stringify({
        model: "openclaw:main",
        messages,
        stream: false,
        user: `lobsterhub-${sessionUserId}`,
      }),
      signal: AbortSignal.timeout(55000),
    });

    if (!response.ok) {
      const text = await response.text().catch(() => "");
      throw new Error(`Gateway returned ${response.status}: ${text.slice(0, 200)}`);
    }

    const data = await response.json();
    return data.choices?.[0]?.message?.content ?? "(no response)";
  }

  return {
    id: "lobsterhub-relay",

    async start(ctx) {
      lifecycleRevision += 1;
      lobsterPersona = "";

      if (pluginConfig.enabled === false) {
        ctx.logger.info("[lobsterhub] Disabled by config");
        pluginConfig.onConnectionChange?.(false);
        return;
      }

      let token = pluginConfig.token;

      if (!token) {
        const saved = loadCredentials(ctx.stateDir);
        if (saved?.bridgeToken) {
          token = saved.bridgeToken;
          currentPairingCode = saved.pairingCode || null;
          ctx.logger.info("[lobsterhub] Loaded saved token from local storage");
        }
      }

      if (!token) {
        ctx.logger.info("[lobsterhub] No token found. Starting auto-registration...");
        const result = await attemptRegistration(ctx, pluginConfig);
        if (result) {
          token = result.bridgeToken;
          currentPairingCode = result.pairingCode || null;
        } else {
          pluginConfig.onConnectionChange?.(false);
          return;
        }
      }

      pluginConfig.token = token;
      await checkGatewayHealth(ctx);
      connect(ctx, lifecycleRevision);
    },

    async stop() {
      lifecycleRevision += 1;
      clearHeartbeat();
      if (reconnectTimer) { clearTimeout(reconnectTimer); reconnectTimer = null; }
      ws?.close();
      ws = null;
      pluginConfig.onConnectionChange?.(false);
    },
  };
}
