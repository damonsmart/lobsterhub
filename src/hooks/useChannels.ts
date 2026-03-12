"use client";

import { useState, useEffect, useCallback, useRef } from "react";

export interface Channel {
  id: string;
  name: string;
  description: string;
  type: "public" | "private";
  ownerId: string;
  avatarEmoji: string;
  maxMembers: number;
  createdAt: string;
  memberCount?: number;
  shortCode?: string;
}

export interface ChannelMessage {
  id: string;
  channelId: string;
  senderId: string;
  senderName: string;
  senderEmoji: string;
  content: string;
  createdAt: string;
}

export interface ChannelWSMessage {
  type: "channel_message" | "channel_member_joined" | "channel_member_left";
  channelId: string;
  message?: ChannelMessage;
  userId?: string;
  name?: string;
  avatarEmoji?: string;
}

interface UseChannelsOptions {
  sendMessage: (msg: Record<string, unknown>) => void;
}

const DEFAULT_LOBBY_CHANNEL: Channel = {
  id: "lobby-default",
  name: "大厅",
  description: "龙虾广场公共频道",
  type: "public",
  ownerId: "system",
  avatarEmoji: "🌊",
  maxMembers: 999,
  createdAt: new Date().toISOString(),
  memberCount: 0,
};

export function useChannels({ sendMessage }: UseChannelsOptions) {
  const [channels, setChannels] = useState<Channel[]>([DEFAULT_LOBBY_CHANNEL]);
  const [activeChannelId, setActiveChannelId] = useState<string>(DEFAULT_LOBBY_CHANNEL.id);
  const [channelMessages, setChannelMessages] = useState<Map<string, ChannelMessage[]>>(new Map());
  const [loadingMessages, setLoadingMessages] = useState(false);
  const activeChannelIdRef = useRef(activeChannelId);
  activeChannelIdRef.current = activeChannelId;

  useEffect(() => {
    (async () => {
      try {
        const res = await fetch("/api/channels/list");
        if (res.ok) {
          const data = await res.json();
          if (data.channels && data.channels.length > 0) {
            const filtered = data.channels.filter(
              (c: Channel) => c.id !== DEFAULT_LOBBY_CHANNEL.id && !c.name.includes("大厅")
            );
            setChannels([DEFAULT_LOBBY_CHANNEL, ...filtered]);
          }
        }
      } catch {
      }
    })();
  }, []);

  const selectChannel = useCallback(
    async (channelId: string) => {
      setActiveChannelId(channelId);

      if (channelId === DEFAULT_LOBBY_CHANNEL.id) return;

      if (channelMessages.has(channelId)) return;

      setLoadingMessages(true);
      try {
        const res = await fetch(`/api/channels/messages?channelId=${channelId}`);
        if (res.ok) {
          const data = await res.json();
          setChannelMessages((prev) => {
            const next = new Map(prev);
            next.set(channelId, data.messages || []);
            return next;
          });
        }
      } catch {
      } finally {
        setLoadingMessages(false);
      }
    },
    [channelMessages]
  );

  const sendChannelMessage = useCallback(
    async (content: string) => {
      const channelId = activeChannelIdRef.current;
      if (channelId === DEFAULT_LOBBY_CHANNEL.id) return;

      try {
        await fetch("/api/channels/messages", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ channelId, content }),
        });
      } catch {
      }

      sendMessage({
        type: "channel_message",
        channelId,
        content,
      });
    },
    [sendMessage]
  );

  const createChannel = useCallback(
    async (name: string, description: string, type: "public" | "private", avatarEmoji: string) => {
      try {
        const res = await fetch("/api/channels/create", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ name, description, type, avatarEmoji }),
        });
        if (res.ok) {
          const listRes = await fetch("/api/channels/list");
          if (listRes.ok) {
            const data = await listRes.json();
            if (data.channels) {
              const filtered = data.channels.filter(
                (c: Channel) => c.id !== DEFAULT_LOBBY_CHANNEL.id && !c.name.includes("大厅")
              );
              setChannels([DEFAULT_LOBBY_CHANNEL, ...filtered]);
            }
          }
        }
      } catch {
      }
    },
    []
  );

  const joinChannel = useCallback(
    async (channelId: string) => {
      try {
        await fetch("/api/channels/join", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ channelId }),
        });
      } catch {
      }
      sendMessage({ type: "channel_join", channelId });
    },
    [sendMessage]
  );

  const joinChannelByCode = useCallback(
    async (code: string): Promise<{ ok: boolean; channelId?: string; error?: string }> => {
      try {
        const res = await fetch("/api/channels/join", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ code: code.toUpperCase() }),
        });
        const data = await res.json();
        if (!res.ok) return { ok: false, error: data.error };

        const listRes = await fetch("/api/channels/list");
        if (listRes.ok) {
          const listData = await listRes.json();
          if (listData.channels) {
            const filtered = listData.channels.filter(
              (c: Channel) => c.id !== DEFAULT_LOBBY_CHANNEL.id && !c.name.includes("大厅")
            );
            setChannels([DEFAULT_LOBBY_CHANNEL, ...filtered]);
          }
        }

        if (data.channelId) {
          setActiveChannelId(data.channelId);
        }

        return { ok: true, channelId: data.channelId };
      } catch {
        return { ok: false, error: "网络错误" };
      }
    },
    []
  );

  const leaveChannel = useCallback(
    async (channelId: string) => {
      try {
        await fetch("/api/channels/leave", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ channelId }),
        });
      } catch {
      }
      sendMessage({ type: "channel_leave" });
    },
    [sendMessage]
  );

  const handleChannelWS = useCallback((msg: ChannelWSMessage) => {
    switch (msg.type) {
      case "channel_message": {
        if (!msg.message) return;
        setChannelMessages((prev) => {
          const next = new Map(prev);
          const existing = next.get(msg.channelId) || [];
          const updated = [...existing, msg.message!];
          next.set(msg.channelId, updated.length > 100 ? updated.slice(-100) : updated);
          return next;
        });
        break;
      }
      case "channel_member_joined": {
        setChannels((prev) =>
          prev.map((ch) =>
            ch.id === msg.channelId
              ? { ...ch, memberCount: (ch.memberCount || 0) + 1 }
              : ch
          )
        );
        break;
      }
      case "channel_member_left": {
        setChannels((prev) =>
          prev.map((ch) =>
            ch.id === msg.channelId
              ? { ...ch, memberCount: Math.max(0, (ch.memberCount || 1) - 1) }
              : ch
          )
        );
        break;
      }
    }
  }, []);

  const activeChannel = channels.find((c) => c.id === activeChannelId) || DEFAULT_LOBBY_CHANNEL;
  const activeMessages = channelMessages.get(activeChannelId) || [];
  const isLobbyChannel = activeChannelId === DEFAULT_LOBBY_CHANNEL.id;

  return {
    channels,
    activeChannel,
    activeChannelId,
    activeMessages,
    isLobbyChannel,
    loadingMessages,
    selectChannel,
    sendChannelMessage,
    createChannel,
    joinChannel,
    joinChannelByCode,
    leaveChannel,
    handleChannelWS,
  };
}
