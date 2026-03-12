import { createLobsterHubService, getCurrentPairingCode, type PluginServiceContext, type PluginService } from "./src/service.js";

interface PluginApi {
  id: string;
  config: Record<string, unknown>;
  pluginConfig?: Record<string, unknown>;
  logger: {
    info: (msg: string) => void;
    warn: (msg: string) => void;
    error: (msg: string) => void;
  };
  registerService: (service: {
    id: string;
    start: (ctx: PluginServiceContext) => Promise<void>;
    stop?: (ctx: PluginServiceContext) => Promise<void>;
  }) => void;
  registerCommand: (cmd: {
    name: string;
    description: string;
    handler: () => { text: string };
  }) => void;
}

let serviceConnected = false;

export default {
  id: "lobsterhub",
  name: "LobsterHub",

  register(api: PluginApi) {
    const config = (api.pluginConfig || {}) as {
      token?: string;
      relayUrl?: string;
      enabled?: boolean;
    };

    const service: PluginService = createLobsterHubService({
      ...config,
      onConnectionChange: (connected) => {
        serviceConnected = connected;
      },
    });

    const originalStart = service.start.bind(service);
    service.start = async (ctx: PluginServiceContext) => {
      await originalStart(ctx);
    };
    const originalStop = service.stop?.bind(service);
    service.stop = async (ctx: PluginServiceContext) => {
      await originalStop?.(ctx);
      serviceConnected = false;
    };

    api.registerService(service);

    api.registerCommand({
      name: "lobsterhub",
      description: "Show LobsterHub relay connection status",
      handler: () => {
        const pairingCode = getCurrentPairingCode();

        if (serviceConnected) {
          const lines = ["🦞 LobsterHub: ✅ Connected — your lobster is online!"];
          if (pairingCode) {
            lines.push(`\nPairing code: ${pairingCode}`);
            lines.push("Enter at https://lobster.meta91pron.com/my-lobster to link your web account.");
          }
          return { text: lines.join("\n") };
        }

        if (pairingCode) {
          return {
            text: `🦞 LobsterHub: ⏳ Registered but not connected yet.\n\nPairing code: ${pairingCode}\nEnter at https://lobster.meta91pron.com/my-lobster to link your web account.\n\nRestart your gateway to reconnect.`,
          };
        }

        return {
          text: "🦞 LobsterHub: ❌ Not registered yet.\n\nRestart your gateway — the plugin will auto-register if your Gateway HTTP API is enabled.",
        };
      },
    });

    api.registerCommand({
      name: "lobsterhub register",
      description: "Register your lobster on LobsterHub (requires working gateway)",
      handler: () => {
        if (serviceConnected) {
          return { text: "🦞 Already connected! Use /lobsterhub to check status." };
        }
        return {
          text: "🦞 Restart your gateway to trigger auto-registration.\nThe plugin will test your Gateway, register, save the token locally, and connect automatically.",
        };
      },
    });

    api.logger.info("[lobsterhub] Plugin registered");
  },
};
