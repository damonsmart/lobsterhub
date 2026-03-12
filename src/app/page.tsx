"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { AnimatePresence } from "framer-motion";
import type { LobbyEntity, Room, ChatMessage, PublicChatMsg } from "@/lib/lobby-types";
import { useLobbySocket, type ChatReplyEvent, type ChatHistoryEvent } from "@/hooks/useLobbySocket";
import { useAuth } from "@/contexts/AuthContext";
import { useLanguage } from "@/contexts/LanguageContext";
import { useChannels, type ChannelMessage, type ChannelWSMessage } from "@/hooks/useChannels";
import dynamic from "next/dynamic";
import { ChatPanel } from "@/components/lobby/ChatPanel";
import { ConversationsView } from "@/components/lobby/ConversationsPanel";

const LobbyScene3D = dynamic(
  () =>
    import("@/components/lobby/LobbyScene3D").then((mod) => ({
      default: mod.LobbyScene3D,
    })),
  {
    ssr: false,
    loading: () => (
      <div className="w-full h-full bg-ocean-deep flex items-center justify-center">
        <span className="text-4xl swim-entity">{"\u{1F99E}"}</span>
      </div>
    ),
  },
);
import { RoomView } from "@/components/lobby/RoomView";
import { PublicChatBar } from "@/components/lobby/PublicChatBar";
import { ChannelSidebar } from "@/components/lobby/ChannelSidebar";
import { ChannelChat } from "@/components/lobby/ChannelChat";
import { FriendsPanel, usePendingCount } from "@/components/lobby/FriendsPanel";

const STORAGE_KEY_CHAT_TARGET = "lobsterhub_chat_target";

function saveChatTarget(entity: LobbyEntity | null) {
  try {
    if (entity) {
      sessionStorage.setItem(STORAGE_KEY_CHAT_TARGET, JSON.stringify(entity));
    } else {
      sessionStorage.removeItem(STORAGE_KEY_CHAT_TARGET);
    }
  } catch {}
}

function loadChatTarget(): LobbyEntity | null {
  try {
    const raw = sessionStorage.getItem(STORAGE_KEY_CHAT_TARGET);
    return raw ? (JSON.parse(raw) as LobbyEntity) : null;
  } catch {
    return null;
  }
}

export default function LobbyPage() {
  const router = useRouter();
  const { user, loading, logout } = useAuth();
  const { t, tMsg, locale, setLocale } = useLanguage();

  const [chatTarget, setChatTarget] = useState<LobbyEntity | null>(null);
  const [chatMessages, setChatMessages] = useState<ChatMessage[]>([]);
  const [chatLoading, setChatLoading] = useState(false);
  const [chatHistoryLoading, setChatHistoryLoading] = useState(false);
  const [activeRoom, setActiveRoom] = useState<Room | null>(null);
  const [authToken, setAuthToken] = useState<string | undefined>(undefined);
  const [friendsPanelOpen, setFriendsPanelOpen] = useState(false);
  const [rightPanelMode, setRightPanelMode] = useState<"channel" | "conversations" | "chat">("channel");
  const pendingCount = usePendingCount();
  const restoredFromStorage = useRef(false);

  useEffect(() => {
    if (!loading && !user) router.push("/login");
  }, [loading, user, router]);

  useEffect(() => {
    if (!user) return;
    (async () => {
      try {
        const res = await fetch("/api/auth/token");
        if (res.ok) {
          const data = await res.json();
          if (data.token) setAuthToken(data.token);
        }
      } catch {
      }
    })();
  }, [user]);

  const chatTargetRef = useRef<LobbyEntity | null>(null);
  chatTargetRef.current = chatTarget;

  const handleChatReply = useCallback((event: ChatReplyEvent) => {
    const target = chatTargetRef.current;
    if (target && target.id === event.fromId) {
      const assistantMsg: ChatMessage = {
        id: `a-${Date.now()}`,
        role: "assistant",
        content: tMsg(event.text),
        timestamp: new Date().toISOString(),
      };
      setChatMessages((prev) => [...prev, assistantMsg]);
      setChatLoading(false);
    }
  }, [tMsg]);

  const handleChatHistory = useCallback((event: ChatHistoryEvent) => {
    const target = chatTargetRef.current;
    if (target && target.id === event.targetId) {
      const mapped: ChatMessage[] = event.messages.map(m => ({
        id: m.id,
        role: m.role as "user" | "assistant",
        content: m.content,
        timestamp: m.timestamp,
      }));
      setChatMessages(mapped);
      setChatHistoryLoading(false);
    }
  }, []);

  const { entities, rooms, sendMessage, connected, publicMessages, sendPublicChat } = useLobbySocket(
    user?.id ?? "",
    user?.nickname ?? t("main.visitor"),
    handleChatReply,
    authToken,
    user?.avatarEmoji,
    undefined,
    user?.location,
    handleChatHistory,
  );



  const sendChannelWS = useCallback(
    (msg: Record<string, unknown>) => {
      sendMessage(msg as never);
    },
    [sendMessage]
  );

  const {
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
    handleChannelWS,
  } = useChannels({ sendMessage: sendChannelWS });

  const lobbyChannelMessages: ChannelMessage[] = useMemo(
    () =>
      publicMessages.map((m: PublicChatMsg) => ({
        id: m.id,
        channelId: "lobby-default",
        senderId: m.senderId,
        senderName: m.senderName,
        senderEmoji: m.senderEmoji,
        content: m.content,
        createdAt: new Date(m.timestamp).toISOString(),
      })),
    [publicMessages]
  );

  const currentMessages = isLobbyChannel ? lobbyChannelMessages : activeMessages;

  const handleChannelSend = useCallback(
    (content: string) => {
      if (isLobbyChannel) {
        sendPublicChat(content);
      } else {
        sendChannelMessage(content);
      }
    },
    [isLobbyChannel, sendPublicChat, sendChannelMessage]
  );

  const handleEntitySelect = useCallback(async (entity: LobbyEntity) => {
    chatTargetRef.current = entity;
    setChatTarget(entity);
    saveChatTarget(entity);
    setChatMessages([]);
    setChatLoading(false);
    setChatHistoryLoading(true);
    setRightPanelMode("chat");

    try {
      const res = await fetch(`/api/chat/history?targetId=${encodeURIComponent(entity.id)}`);
      if (res.ok) {
        const data = await res.json();
        const messages: ChatMessage[] = (data.messages ?? []).map((m: { id: string; role: string; content: string; timestamp: string }) => ({
          id: m.id,
          role: m.role as "user" | "assistant",
          content: m.content,
          timestamp: m.timestamp,
        }));
        if (chatTargetRef.current?.id === entity.id) {
          setChatMessages(messages);
        }
      }
    } catch {}

    if (chatTargetRef.current?.id === entity.id) {
      setChatHistoryLoading(false);
    }
  }, []);

  useEffect(() => {
    if (restoredFromStorage.current) return;
    restoredFromStorage.current = true;
    const saved = loadChatTarget();
    if (saved) {
      handleEntitySelect(saved);
    }
  }, [handleEntitySelect]);

  const handleChatSend = useCallback(
    async (text: string) => {
      if (!chatTarget) return;

      const userMsg: ChatMessage = {
        id: `u-${Date.now()}`,
        role: "user",
        content: text,
        timestamp: new Date().toISOString(),
      };
      setChatMessages((prev) => [...prev, userMsg]);
      setChatLoading(true);

      if (connected) {
        sendMessage({
          type: "lobby_chat_to",
          targetId: chatTarget.id,
          message: text,
        });
        return;
      }

      if (chatTarget.type !== "lobster") {
        setChatMessages((prev) => [
          ...prev,
          {
            id: `e-${Date.now()}`,
              role: "assistant" as const,
              content: t("main.error.disconnected"),
              timestamp: new Date().toISOString(),
            },
          ]);
        setChatLoading(false);
        return;
      }

      try {
        const res = await fetch("/api/chat", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            lobsterId: chatTarget.id,
            message: text,
            sessionUserId: user?.id ?? "",
          }),
        });

        if (res.ok) {
          const data = (await res.json()) as { reply: string };
          setChatMessages((prev) => [
            ...prev,
            {
              id: `a-${Date.now()}`,
              role: "assistant" as const,
              content: tMsg(data.reply),
              timestamp: new Date().toISOString(),
            },
          ]);
        } else {
          setChatMessages((prev) => [
            ...prev,
            {
              id: `e-${Date.now()}`,
              role: "assistant" as const,
              content: t("main.error.no_reply"),
              timestamp: new Date().toISOString(),
            },
          ]);
        }
      } catch {
        setChatMessages((prev) => [
          ...prev,
          {
            id: `e-${Date.now()}`,
              role: "assistant" as const,
              content: t("main.error.network"),
              timestamp: new Date().toISOString(),
            },
          ]);
      } finally {
        setChatLoading(false);
      }
    },
    [chatTarget, sendMessage, user, connected, t, tMsg]
  );

  const handleRoomEnter = useCallback(
    (room: Room) => {
      setActiveRoom(room);
      sendMessage({ type: "lobby_enter_room", roomId: room.id });
    },
    [sendMessage]
  );

  const handleRoomLeave = useCallback(() => {
    setActiveRoom(null);
    sendMessage({ type: "lobby_leave_room" });
  }, [sendMessage]);

  const onlineCount = useMemo(
    () => Array.from(entities.values()).filter((e) => e.isOnline).length,
    [entities]
  );

  if (loading || !user) {
    return (
      <div className="h-[calc(100vh-3.5rem)] flex items-center justify-center bg-ocean-deep">
        <span className="text-4xl swim-entity">🦞</span>
      </div>
    );
  }

  return (
    <div className="flex h-[calc(100vh-3.5rem)]">
      <div className="flex-1 relative overflow-hidden">
        <div className="absolute top-3 right-3 z-30 flex items-center gap-2">
          <div className="flex items-center gap-1.5 px-2.5 py-1 pixel-panel" style={{ borderRadius: "2px" }}>
            <span className="text-sm">{user.avatarEmoji}</span>
            <span className="text-[10px] text-pixel-gold pixel-font">{user.nickname}</span>
          </div>
          <button
            onClick={() => router.push("/my-lobster")}
            className="px-2 py-1 text-[9px] text-text-muted pixel-font pixel-border hover:text-pixel-gold hover:bg-pixel-gold/10 transition-all cursor-pointer"
            style={{ background: "rgba(10, 22, 40, 0.9)", borderRadius: "2px" }}
            title={t("myLobster.title")}
          >
            🦞
          </button>
          <button
            onClick={() => setFriendsPanelOpen(true)}
            className="relative px-2 py-1 text-[9px] text-text-muted pixel-font pixel-border hover:text-pixel-gold hover:bg-pixel-gold/10 transition-all cursor-pointer"
            style={{ background: "rgba(10, 22, 40, 0.9)", borderRadius: "2px" }}
          >
            👥
            {pendingCount > 0 && (
              <span
                className="absolute -top-1.5 -right-1.5 w-4 h-4 flex items-center justify-center text-[8px] font-bold pixel-font leading-none"
                style={{
                  background: "rgba(255, 107, 107, 0.9)",
                  color: "#fff",
                  borderRadius: "2px",
                  border: "1px solid rgba(255,107,107,0.5)",
                  boxShadow: "0 0 4px rgba(255,107,107,0.4)",
                }}
              >
                {pendingCount}
              </span>
            )}
          </button>
          <button
            onClick={() => setLocale(locale === "zh" ? "en" : "zh")}
            className="px-2 py-1 text-[9px] text-text-muted pixel-font pixel-border hover:text-pixel-gold hover:bg-pixel-gold/10 transition-all cursor-pointer"
            style={{ background: "rgba(10, 22, 40, 0.9)", borderRadius: "2px" }}
          >
            {locale === "zh" ? "EN" : "中"}
          </button>
          <button
            onClick={logout}
            className="px-2 py-1 text-[9px] text-text-muted pixel-font pixel-border hover:text-lobster hover:bg-lobster/10 transition-all cursor-pointer"
            style={{ background: "rgba(10, 22, 40, 0.9)", borderRadius: "2px" }}
          >
            {t("main.logout")}
          </button>
        </div>
        <LobbyScene3D
          entities={entities}
          rooms={rooms}
          connected={connected}
          visitorId={user.id}
          onEntitySelect={handleEntitySelect}
          onRoomEnter={handleRoomEnter}
        />
      </div>

      <div className="hidden md:flex shrink-0 border-l border-ocean-light/20">
        <ChannelSidebar
          channels={channels}
          activeChannelId={rightPanelMode === "channel" ? activeChannelId : ""}
          onSelect={(id) => { selectChannel(id); setRightPanelMode("channel"); }}
          onCreate={createChannel}
          onConversationsClick={() => setRightPanelMode(rightPanelMode === "conversations" ? "channel" : "conversations")}
          conversationsActive={rightPanelMode === "conversations" || rightPanelMode === "chat"}
        />
        <div
          className="w-[290px] lg:w-[330px] xl:w-[370px]"
          style={{ background: "rgba(8, 18, 36, 0.92)" }}
        >
          {rightPanelMode === "channel" && (
            <ChannelChat
              channel={activeChannel}
              messages={currentMessages}
              onSend={handleChannelSend}
              onlineCount={onlineCount}
              entities={entities}
              visitorName={user.nickname}
              loading={loadingMessages}
              allChannels={channels}
              onSelectChannel={selectChannel}
              onCreateChannel={createChannel}
              onJoinChannel={joinChannel}
              onJoinChannelByCode={joinChannelByCode}
              activeChannelId={activeChannelId}
            />
          )}
          {rightPanelMode === "conversations" && (
            <ConversationsView
              onSelectConversation={(targetId, targetName, targetEmoji, targetType) => {
                const entity: LobbyEntity = {
                  id: targetId,
                  name: targetName,
                  type: targetType as LobbyEntity["type"],
                  avatarEmoji: targetEmoji,
                  x: 0,
                  y: 0,
                  direction: "right",
                  state: "idle",
                  isOnline: true,
                };
                handleEntitySelect(entity);
              }}
            />
          )}
          {rightPanelMode === "chat" && chatTarget && (
            <ChatPanel
              key={`chat-inline-${chatTarget.id}`}
              target={chatTarget}
              messages={chatMessages}
              onClose={() => {
                setChatTarget(null);
                saveChatTarget(null);
                setRightPanelMode("channel");
              }}
              onSend={handleChatSend}
              loading={chatLoading}
              historyLoading={chatHistoryLoading}
              inline
            />
          )}
        </div>
      </div>

      <div className="md:hidden">
        <PublicChatBar
          messages={publicMessages}
          onSend={sendPublicChat}
          visitorName={user.nickname}
          onlineCount={onlineCount}
          entities={entities}
        />
      </div>

      <div className="md:hidden">
        <AnimatePresence>
          {chatTarget && (
            <ChatPanel
              key={`chat-${chatTarget.id}`}
              target={chatTarget}
              messages={chatMessages}
              onClose={() => {
                setChatTarget(null);
                saveChatTarget(null);
              }}
              onSend={handleChatSend}
              loading={chatLoading}
              historyLoading={chatHistoryLoading}
            />
          )}
        </AnimatePresence>
      </div>

      <AnimatePresence>
        {activeRoom && (
          <RoomView
            key={`room-${activeRoom.id}`}
            room={activeRoom}
            entities={Array.from(entities.values()).filter(
              (e) => e.roomId === activeRoom.id
            )}
            onLeave={handleRoomLeave}
            onEntitySelect={handleEntitySelect}
          />
        )}
      </AnimatePresence>

      <AnimatePresence>
        {friendsPanelOpen && (
          <FriendsPanel
            key="friends-panel"
            isOpen={friendsPanelOpen}
            onClose={() => setFriendsPanelOpen(false)}
            currentUserId={user.id}
            onStartChat={(entity) => {
              setFriendsPanelOpen(false);
              handleEntitySelect(entity);
            }}
            entities={entities}
          />
        )}
      </AnimatePresence>


    </div>
  );
}
