"use client";

import { useEffect, useRef, useState, useCallback } from "react";
import type {
  LobbyEntity,
  Room,
  LobbyServerMsg,
  LobbyClientMsg,
  PublicChatMsg,
  ChannelMessage,
} from "@/lib/lobby-types";
import type { LobsterPublic } from "@/lib/types";

export interface ChatReplyEvent {
  fromId: string;
  fromName: string;
  text: string;
}

export interface ChatHistoryEvent {
  targetId: string;
  messages: Array<{ id: string; role: string; content: string; timestamp: string }>;
}

export interface ChannelEvent {
  type: "channel_message" | "channel_member_joined" | "channel_member_left";
  channelId: string;
  message?: ChannelMessage;
  userId?: string;
  name?: string;
  avatarEmoji?: string;
}

const RECONNECT_DELAY = 5000;

const DEFAULT_ROOMS: Room[] = [
  {
    id: "tea-room",
    name: "☕ 茶水间",
    description: "来杯茶，随便聊聊",
    portalX: 72,
    portalY: 20,
    occupantCount: 0,
    maxOccupants: 10,
    theme: "cozy",
  },
  {
    id: "game-corner",
    name: "🎮 游戏角",
    description: "轻松一下，聊聊游戏",
    portalX: 78,
    portalY: 52,
    occupantCount: 0,
    maxOccupants: 8,
    theme: "neon",
  },
  {
    id: "library",
    name: "📚 知识库",
    description: "严肃话题，深度交流",
    portalX: 18,
    portalY: 72,
    occupantCount: 0,
    maxOccupants: 6,
    theme: "warm",
  },
];

const NPC_ENTITIES: LobbyEntity[] = [
  {
    id: "npc-guide",
    name: "导游虾",
    type: "npc",
    avatarEmoji: "🦐",
    x: 15,
    y: 22,
    direction: "right",
    state: "idle",
    isOnline: true,
    persona: "热情好客的导游，欢迎每一位来到龙虾广场的朋友",
  },
  {
    id: "npc-philosopher",
    name: "哲学虾",
    type: "npc",
    avatarEmoji: "🧠",
    x: 30,
    y: 55,
    direction: "left",
    state: "idle",
    isOnline: true,
    persona: "喜欢思考人生意义的深邃哲学家",
  },
  {
    id: "npc-gossip",
    name: "八卦虾",
    type: "npc",
    avatarEmoji: "💬",
    x: 55,
    y: 68,
    direction: "right",
    state: "idle",
    isOnline: true,
    persona: "广场上最了解八卦的小虾米",
  },
];

const NPC_BUBBLES: Record<string, string[]> = {
  "npc-guide": [
    "欢迎来到龙虾广场！🎉",
    "点击龙虾就可以和它聊天哦～",
    "试试进入茶水间，和大家一起聊聊天！",
    "这里每只龙虾都有自己独特的个性～",
  ],
  "npc-philosopher": [
    "我思故我虾……",
    "如果一只龙虾在深海哲思，有虾听见吗？",
    "存在先于虾壳。",
    "海洋如此广阔，而我们不过是水中一粟。",
  ],
  "npc-gossip": [
    "哇，今天广场好热闹！",
    "听说有新龙虾要入驻了！",
    "茶水间刚才聊得可火了～",
    "你知道吗？那只龙虾超有个性的！",
  ],
};

function lobsterToEntity(l: LobsterPublic, index: number): LobbyEntity {
  const angle = (index * 137.5 * Math.PI) / 180;
  const radius = 12 + index * 6;
  return {
    id: l.id,
    name: l.name,
    type: "lobster",
    avatarEmoji: l.avatarEmoji || "🦞",
    x: Math.min(85, Math.max(15, 50 + radius * Math.cos(angle))),
    y: Math.min(78, Math.max(25, 45 + radius * Math.sin(angle) * 0.6)),
    direction: index % 2 === 0 ? "left" : "right",
    state: "idle",
    isOnline: l.isOnline,
    persona: l.persona,
  };
}

interface UseLobbySocketReturn {
  entities: Map<string, LobbyEntity>;
  rooms: Room[];
  sendMessage: (msg: LobbyClientMsg) => void;
  connected: boolean;
  publicMessages: PublicChatMsg[];
  sendPublicChat: (message: string) => void;
}

export function useLobbySocket(
  visitorId: string,
  visitorName: string,
  onChatReply?: (event: ChatReplyEvent) => void,
  authToken?: string,
  avatarEmoji?: string,
  onChannelEvent?: (event: ChannelEvent) => void,
  location?: string,
  onChatHistory?: (event: ChatHistoryEvent) => void,
): UseLobbySocketReturn {
  const [entities, setEntities] = useState<Map<string, LobbyEntity>>(
    new Map()
  );
  const [rooms, setRooms] = useState<Room[]>(DEFAULT_ROOMS);
  const [publicMessages, setPublicMessages] = useState<PublicChatMsg[]>([]);
  const [connected, setConnected] = useState(false);
  const wsRef = useRef<WebSocket | null>(null);
  const reconnectTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const npcTimer = useRef<ReturnType<typeof setInterval> | undefined>(undefined);
  const fallbackLoaded = useRef(false);
  const onChatReplyRef = useRef(onChatReply);
  onChatReplyRef.current = onChatReply;
  const onChannelEventRef = useRef(onChannelEvent);
  onChannelEventRef.current = onChannelEvent;
  const onChatHistoryRef = useRef(onChatHistory);
  onChatHistoryRef.current = onChatHistory;

  const loadFallback = useCallback(async () => {
    if (fallbackLoaded.current) return;
    fallbackLoaded.current = true;

    try {
      const res = await fetch("/api/lobsters");
      const data = (await res.json()) as { lobsters: LobsterPublic[] };
      const lobsters = data.lobsters || [];
      const entityMap = new Map<string, LobbyEntity>();

      NPC_ENTITIES.forEach((npc) => entityMap.set(npc.id, { ...npc }));
      lobsters.forEach((l, i) => {
        const entity = lobsterToEntity(l, i);
        entityMap.set(entity.id, entity);
      });

      setEntities(entityMap);
      setRooms(DEFAULT_ROOMS);
    } catch {
      const entityMap = new Map<string, LobbyEntity>();
      NPC_ENTITIES.forEach((npc) => entityMap.set(npc.id, { ...npc }));
      setEntities(entityMap);
    }
  }, []);

  const startNpcBubbles = useCallback(() => {
    if (npcTimer.current) return;
    npcTimer.current = setInterval(() => {
      setEntities((prev) => {
        const next = new Map(prev);
        const npcIds = NPC_ENTITIES.map((n) => n.id);
        const targetId = npcIds[Math.floor(Math.random() * npcIds.length)];
        const npc = next.get(targetId);
        if (!npc) return prev;

        if (Math.random() < 0.4) {
          const bubbles = NPC_BUBBLES[targetId] || [];
          const text = bubbles[Math.floor(Math.random() * bubbles.length)];
          next.set(targetId, {
            ...npc,
            state: "talking",
            bubble: { text, expiresAt: Date.now() + 4000 },
          });
        } else if (Math.random() < 0.5) {
          const dx = (Math.random() - 0.5) * 14;
          const dy = (Math.random() - 0.5) * 10;
          next.set(targetId, {
            ...npc,
            state: "walking",
            x: Math.min(88, Math.max(8, npc.x + dx)),
            y: Math.min(80, Math.max(18, npc.y + dy)),
            direction: dx > 0 ? "right" : "left",
            bubble: undefined,
          });
        }

        return next;
      });
    }, 4000);
  }, []);

  const handleMessage = useCallback((ev: MessageEvent) => {
    let msg: LobbyServerMsg;
    try {
      msg = JSON.parse(ev.data as string) as LobbyServerMsg;
    } catch {
      return;
    }

    switch (msg.type) {
      case "lobby_state": {
        const map = new Map<string, LobbyEntity>();
        msg.entities.forEach((e) => map.set(e.id, e));
        setEntities(map);
        setRooms(msg.rooms);
        if (msg.publicChat) {
          setPublicMessages(msg.publicChat);
        }
        break;
      }
      case "lobby_entity_update":
        setEntities((prev) => {
          const next = new Map(prev);
          next.set(msg.entity.id, msg.entity);
          return next;
        });
        break;
      case "lobby_entity_remove":
        setEntities((prev) => {
          const next = new Map(prev);
          next.delete(msg.entityId);
          return next;
        });
        break;
      case "lobby_bubble":
        setEntities((prev) => {
          const next = new Map(prev);
          const entity = next.get(msg.entityId);
          if (entity) {
            next.set(msg.entityId, {
              ...entity,
              state: "talking",
              bubble: {
                text: msg.text,
                expiresAt: Date.now() + msg.duration,
              },
            });
          }
          return next;
        });
        break;
      case "lobby_room_update":
        setRooms((prev) =>
          prev.map((r) => (r.id === msg.room.id ? msg.room : r))
        );
        break;
      case "lobby_public_msg":
        setPublicMessages((prev) => {
          const next = [...prev, msg.msg];
          return next.length > 50 ? next.slice(-50) : next;
        });
        break;
      case "lobby_chat_reply":
        setEntities((prev) => {
          const next = new Map(prev);
          const entity = next.get(msg.fromId);
          if (entity) {
            next.set(msg.fromId, {
              ...entity,
              state: "talking",
              bubble: { text: msg.text, expiresAt: Date.now() + 5000 },
            });
          }
          return next;
        });
        onChatReplyRef.current?.({
          fromId: msg.fromId,
          fromName: msg.fromName,
          text: msg.text,
        });
        break;
      case "lobby_chat_history":
        onChatHistoryRef.current?.({
          targetId: msg.targetId,
          messages: msg.messages,
        });
        break;
      case "channel_message":
        onChannelEventRef.current?.({
          type: "channel_message",
          channelId: msg.channelId,
          message: msg.message,
        });
        break;
      case "channel_member_joined":
        onChannelEventRef.current?.({
          type: "channel_member_joined",
          channelId: msg.channelId,
          userId: msg.userId,
          name: msg.name,
          avatarEmoji: msg.avatarEmoji,
        });
        break;
      case "channel_member_left":
        onChannelEventRef.current?.({
          type: "channel_member_left",
          channelId: msg.channelId,
          userId: msg.userId,
        });
        break;
    }
  }, []);

  const connect = useCallback(() => {
    if (typeof window === "undefined") return;

    const proto = window.location.protocol === "https:" ? "wss:" : "ws:";
    const params = new URLSearchParams({ lobby: "true", name: visitorName });
    if (authToken) {
      params.set("token", authToken);
    } else {
      params.set("visitorId", visitorId);
    }
    if (avatarEmoji) {
      params.set("avatar", avatarEmoji);
    }
    if (location) {
      params.set("location", location);
    }
    const url = `${proto}//${window.location.host}/relay/ws?${params.toString()}`;

    try {
      const ws = new WebSocket(url);
      wsRef.current = ws;

      ws.onopen = () => {
        setConnected(true);
        fallbackLoaded.current = false;
        ws.send(
          JSON.stringify({
            type: "lobby_join",
            visitorId,
            name: visitorName,
          } satisfies LobbyClientMsg)
        );
      };

      ws.onmessage = handleMessage;

      ws.onclose = () => {
        setConnected(false);
        wsRef.current = null;
        loadFallback();
        startNpcBubbles();
        reconnectTimer.current = setTimeout(connect, RECONNECT_DELAY);
      };

      ws.onerror = () => {
        ws.close();
      };
    } catch {
      loadFallback();
      startNpcBubbles();
      reconnectTimer.current = setTimeout(connect, RECONNECT_DELAY);
    }
  }, [visitorId, visitorName, authToken, avatarEmoji, location, handleMessage, loadFallback, startNpcBubbles]);

  useEffect(() => {
    loadFallback();
    startNpcBubbles();
    connect();

    return () => {
      if (reconnectTimer.current) clearTimeout(reconnectTimer.current);
      if (npcTimer.current) clearInterval(npcTimer.current);
      wsRef.current?.close();
    };
  }, [connect, loadFallback, startNpcBubbles]);

  const sendMessage = useCallback((msg: LobbyClientMsg) => {
    if (wsRef.current?.readyState === WebSocket.OPEN) {
      wsRef.current.send(JSON.stringify(msg));
    }
  }, []);

  const sendPublicChat = useCallback((message: string) => {
    if (wsRef.current?.readyState === WebSocket.OPEN) {
      wsRef.current.send(JSON.stringify({ type: "lobby_public_chat", message }));
    }
  }, []);

  return { entities, rooms, sendMessage, connected, publicMessages, sendPublicChat };
}
