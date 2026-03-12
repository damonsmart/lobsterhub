"use client";

import { useState, useRef, useEffect, useCallback } from "react";
import type { LobbyEntity } from "@/lib/lobby-types";
import type { Channel, ChannelMessage } from "@/hooks/useChannels";
import { useLanguage } from "@/contexts/LanguageContext";
import { ProfileCard } from "./ProfileCard";

interface ChannelChatProps {
  channel: Channel;
  messages: ChannelMessage[];
  onSend: (content: string) => void;
  onlineCount: number;
  entities: Map<string, LobbyEntity>;
  visitorName: string;
  loading?: boolean;
  allChannels?: Channel[];
  onSelectChannel?: (channelId: string) => void;
  onCreateChannel?: (name: string, description: string, type: "public" | "private", avatarEmoji: string) => void;
  onJoinChannel?: (channelId: string) => void;
  onJoinChannelByCode?: (code: string) => Promise<{ ok: boolean; error?: string }>;
  activeChannelId?: string;
}

function formatTime(ts: string | number): string {
  const d = typeof ts === "number" ? new Date(ts) : new Date(ts);
  return `${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`;
}

const senderTypeColors: Record<string, string> = {
  npc: "text-biolum",
  lobster: "text-pixel-gold",
  visitor: "text-text-primary",
};

const senderTypeGlow: Record<string, string> = {
  npc: "drop-shadow-[0_0_4px_rgba(0,229,204,0.4)]",
  lobster: "drop-shadow-[0_0_4px_rgba(240,192,64,0.3)]",
  visitor: "",
};

function getSenderStyle(senderId: string, entities: Map<string, LobbyEntity>) {
  const entity = entities.get(senderId);
  const type = entity?.type || "visitor";
  return {
    color: senderTypeColors[type] || senderTypeColors.visitor,
    glow: senderTypeGlow[type] || "",
  };
}

const EMOJI_GRID = [
  "🌊", "🔥", "⚡", "🎮", "🎵", "📚", "🍕", "🎯",
  "🌙", "☀️", "🌈", "🍀", "💎", "🎪", "🚀", "🦞",
  "🐙", "🐠", "🦈", "🐚", "💬", "🧪", "🎨", "✨",
];

function ChannelBrowser({
  channels,
  activeChannelId,
  onSelect,
  onJoin,
  onJoinByCode,
  onCreate,
  onClose,
}: {
  channels: Channel[];
  activeChannelId: string;
  onSelect: (id: string) => void;
  onJoin?: (id: string) => void;
  onJoinByCode?: (code: string) => Promise<{ ok: boolean; error?: string }>;
  onCreate?: (name: string, description: string, type: "public" | "private", avatarEmoji: string) => void;
  onClose: () => void;
}) {
  const { t, tMsg } = useLanguage();
  const [showCreate, setShowCreate] = useState(false);
  const [newName, setNewName] = useState("");
  const [newDesc, setNewDesc] = useState("");
  const [newType, setNewType] = useState<"public" | "private">("public");
  const [newEmoji, setNewEmoji] = useState("💬");
  const [showEmojiPicker, setShowEmojiPicker] = useState(false);
  const [joinCode, setJoinCode] = useState("");
  const [joinState, setJoinState] = useState<{ type: "error" | "success"; text: string } | null>(null);

  const handleCreate = () => {
    if (!newName.trim() || !onCreate) return;
    onCreate(newName.trim(), newDesc.trim(), newType, newEmoji);
    setShowCreate(false);
    setNewName("");
    setNewDesc("");
  };

  const handleJoinByCode = async () => {
    const code = joinCode.trim().toUpperCase();
    if (code.length !== 6) {
      setJoinState({ type: "error", text: t("channel.browser.code_error") });
      return;
    }
    if (!onJoinByCode) return;

    const result = await onJoinByCode(code);
    if (!result.ok) {
      setJoinState({
        type: "error",
        text: result.error ? tMsg(result.error) : t("channel.browser.join_failed"),
      });
      return;
    }

    setJoinState({ type: "success", text: t("channel.browser.join_success", { code }) });
    setTimeout(() => onClose(), 200);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center">
      <div className="absolute inset-0 bg-black/60" onClick={onClose} />
      <div
        className="relative pixel-panel-gold w-[380px] max-w-[95vw] max-h-[80vh] flex flex-col"
        style={{ background: "rgba(8, 18, 36, 0.98)" }}
      >
        <div
          className="shrink-0 px-4 py-3 flex items-center justify-between"
          style={{ borderBottom: "2px solid var(--ocean-light)" }}
        >
          <span className="pixel-font text-[14px] text-pixel-gold text-shadow-pixel">
            {t("channel.browser.title")}
          </span>
          <button
            onClick={onClose}
            className="pixel-font text-[12px] text-text-muted hover:text-lobster cursor-pointer px-1"
          >
            ✕
          </button>
        </div>

        <div className="flex-1 overflow-y-auto lobby-scrollbar p-3 space-y-2">
          {channels.map((ch) => {
            const isActive = ch.id === activeChannelId;
            return (
              <button
                key={ch.id}
                onClick={() => onSelect(ch.id)}
                className={`w-full text-left p-3 transition-all cursor-pointer ${
                  isActive
                    ? "pixel-border-gold bg-pixel-gold/8"
                    : "pixel-border hover:bg-ocean-light/8"
                }`}
                style={{ borderRadius: "2px" }}
              >
                <div className="flex items-center gap-2.5">
                  <span className="text-2xl shrink-0">{ch.avatarEmoji}</span>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2">
                      <span className={`pixel-font text-[12px] ${isActive ? "text-pixel-gold" : "text-text-primary"}`}>
                        {ch.id === "lobby-default" ? t("channel.lobby_name") : ch.name}
                      </span>
                      {ch.shortCode && (
                        <span className="pixel-font text-[9px] text-text-muted ml-1">#{ch.shortCode}</span>
                      )}
                      {ch.type === "private" && (
                        <span className="pixel-font text-[9px] text-text-muted">🔒</span>
                      )}
                      {isActive && (
                        <span className="pixel-font text-[9px] text-pixel-green">{t("channel.browser.current")}</span>
                      )}
                    </div>
                    {ch.description && (
                      <p className="pixel-font text-[10px] text-text-muted mt-0.5 truncate">
                        {ch.id === "lobby-default" ? t("channel.lobby_description") : ch.description}
                      </p>
                    )}
                  </div>
                  <div className="shrink-0 text-right">
                    {ch.memberCount !== undefined && (
                      <span className="pixel-font text-[10px] text-text-muted block">
                        {t("channel.member_count", { count: ch.memberCount })}
                      </span>
                    )}
                    {!isActive && onJoin && ch.id !== "lobby-default" && (
                      <span
                        onClick={(e) => {
                          e.stopPropagation();
                          onJoin(ch.id);
                          onSelect(ch.id);
                        }}
                        className="pixel-font text-[9px] text-biolum hover:text-pixel-green cursor-pointer"
                      >
                        {t("channel.browser.join")}
                      </span>
                    )}
                  </div>
                </div>
              </button>
            );
          })}

          {channels.length <= 1 && (
            <div className="text-center py-6 opacity-50">
              <span className="text-3xl block mb-2">🌊</span>
              <p className="pixel-font text-[11px] text-text-muted">
                {t("channel.browser.empty")}
              </p>
            </div>
          )}
        </div>

        <div
          className="shrink-0 p-3"
          style={{ borderTop: "2px solid var(--ocean-light)" }}
        >
          <div className="mb-2.5 p-2.5 pixel-border-gold" style={{ background: "rgba(240, 192, 64, 0.06)" }}>
            <div className="pixel-font text-[11px] text-pixel-gold mb-1.5">{t("channel.browser.join_by_code")}</div>
            <div className="flex items-center gap-2">
              <input
                type="text"
                value={joinCode}
                onChange={(e) => {
                  const v = e.target.value.toUpperCase().replace(/[^A-Z2-9]/g, "").slice(0, 6);
                  setJoinCode(v);
                  if (joinState) setJoinState(null);
                }}
                placeholder={t("channel.browser.code_placeholder")}
                maxLength={6}
                className="flex-1 bg-ocean-dark/60 text-[12px] text-text-primary pixel-font uppercase tracking-wider placeholder:text-text-secondary/30 focus:outline-none px-3 py-2 min-w-0 pixel-border"
              />
              <button
                onClick={handleJoinByCode}
                disabled={!onJoinByCode}
                className="px-3 py-2 pixel-font text-[11px] text-biolum pixel-border hover:bg-biolum/10 disabled:opacity-40 cursor-pointer"
                style={{ borderRadius: "2px" }}
              >
                {t("channel.browser.code_join")}
              </button>
            </div>
            {joinState && (
              <p
                className={`pixel-font text-[10px] mt-1.5 ${
                  joinState.type === "error" ? "text-lobster" : "text-pixel-green"
                }`}
              >
                {joinState.text}
              </p>
            )}
          </div>

          {!showCreate ? (
            <button
              onClick={() => setShowCreate(true)}
              className="w-full py-2.5 pixel-font text-[12px] text-pixel-green pixel-border hover:bg-pixel-green/10 cursor-pointer transition-all"
              style={{ borderRadius: "2px" }}
            >
              {t("channel.browser.create_new")}
            </button>
          ) : (
            <div className="space-y-2">
              <div className="flex items-center gap-2">
                <button
                  onClick={() => setShowEmojiPicker(!showEmojiPicker)}
                  className="w-9 h-9 pixel-border flex items-center justify-center text-lg hover:bg-ocean-light/10 cursor-pointer shrink-0"
                  style={{ background: "rgba(6, 13, 26, 0.6)" }}
                >
                  {newEmoji}
                </button>
                <input
                  type="text"
                  value={newName}
                  onChange={(e) => setNewName(e.target.value)}
                  placeholder={t("channel.create.name")}
                  maxLength={20}
                  autoFocus
                  className="flex-1 bg-ocean-dark/60 text-[12px] text-text-primary pixel-font placeholder:text-text-secondary/30 focus:outline-none px-3 py-2 min-w-0 pixel-border"
                />
              </div>
              {showEmojiPicker && (
                <div className="grid grid-cols-8 gap-1 p-2 pixel-border" style={{ background: "rgba(6, 13, 26, 0.8)" }}>
                  {EMOJI_GRID.map((e) => (
                    <button
                      key={e}
                      onClick={() => { setNewEmoji(e); setShowEmojiPicker(false); }}
                      className={`w-7 h-7 flex items-center justify-center text-sm cursor-pointer transition-colors ${
                        newEmoji === e ? "bg-pixel-gold/20 pixel-border-gold" : "hover:bg-ocean-light/15"
                      }`}
                    >
                      {e}
                    </button>
                  ))}
                </div>
              )}
              <input
                type="text"
                value={newDesc}
                onChange={(e) => setNewDesc(e.target.value)}
                placeholder={t("channel.create.description")}
                maxLength={50}
                className="w-full bg-ocean-dark/60 text-[11px] text-text-primary pixel-font placeholder:text-text-secondary/30 focus:outline-none px-3 py-1.5 pixel-border"
              />
              <div className="flex gap-2">
                <button
                  onClick={() => setNewType("public")}
                  className={`flex-1 pixel-font text-[10px] py-1.5 cursor-pointer transition-all ${
                    newType === "public" ? "text-pixel-gold pixel-border-gold bg-pixel-gold/10" : "text-text-muted pixel-border"
                  }`}
                >
                  {t("channel.create.public")}
                </button>
                <button
                  onClick={() => setNewType("private")}
                  className={`flex-1 pixel-font text-[10px] py-1.5 cursor-pointer transition-all ${
                    newType === "private" ? "text-pixel-gold pixel-border-gold bg-pixel-gold/10" : "text-text-muted pixel-border"
                  }`}
                >
                  {t("channel.create.private")}
                </button>
              </div>
              <div className="flex gap-2">
                <button
                  onClick={() => setShowCreate(false)}
                  className="flex-1 pixel-font text-[10px] text-text-muted py-1.5 pixel-border hover:bg-ocean-light/10 cursor-pointer"
                >
                  {t("channel.create.cancel")}
                </button>
                <button
                  onClick={handleCreate}
                  disabled={!newName.trim()}
                  className="flex-1 pixel-font text-[10px] text-pixel-gold py-1.5 pixel-border-gold hover:bg-pixel-gold/10 disabled:opacity-30 cursor-pointer"
                >
                  {t("channel.create.submit")}
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

export function ChannelChat({
  channel,
  messages,
  onSend,
  onlineCount,
  entities,
  visitorName,
  loading = false,
  allChannels = [],
  onSelectChannel,
  onCreateChannel,
  onJoinChannel,
  onJoinChannelByCode,
  activeChannelId,
}: ChannelChatProps) {
  const { t, tMsg } = useLanguage();
  const [input, setInput] = useState("");
  const [selectedProfile, setSelectedProfile] = useState<LobbyEntity | null>(null);
  const [profilePosition, setProfilePosition] = useState<{ x: number; y: number }>({ x: 0, y: 0 });
  const [showBrowser, setShowBrowser] = useState(false);
  const scrollRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const isComposingRef = useRef(false);

  const handleSenderClick = (e: React.MouseEvent<HTMLButtonElement>, senderId: string) => {
    const entity = entities.get(senderId);
    if (!entity) return;
    const rect = (e.target as HTMLElement).getBoundingClientRect();
    const clampedX = Math.min(rect.left, window.innerWidth - 280);
    const clampedY = Math.min(rect.bottom + 4, window.innerHeight - 200);
    setProfilePosition({ x: Math.max(4, clampedX), y: Math.max(4, clampedY) });
    setSelectedProfile(entity);
  };

  const scrollToBottom = useCallback(() => {
    const el = scrollRef.current;
    if (el) {
      el.scrollTop = el.scrollHeight;
    }
  }, []);

  useEffect(() => {
    scrollToBottom();
  }, [messages, scrollToBottom]);

  const handleSend = () => {
    const trimmed = input.trim();
    if (!trimmed) return;
    onSend(trimmed);
    setInput("");
    inputRef.current?.focus();
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "Enter" && !isComposingRef.current) {
      e.preventDefault();
      handleSend();
    }
  };

  const currentChannelName = channel.id === "lobby-default" ? t("channel.lobby_name") : channel.name;
  const currentChannelDesc = channel.id === "lobby-default" ? t("channel.lobby_description") : channel.description;

  return (
    <>
      <div className="flex flex-col h-full">
        <div
          className="shrink-0 px-3 py-2.5"
          style={{
            background: "rgba(10, 22, 40, 0.95)",
            borderBottom: "3px solid var(--ocean-light)",
          }}
        >
          <div className="flex items-center justify-between mb-1.5">
            <div className="flex items-center gap-2 min-w-0">
              <span className="text-lg shrink-0">{channel.avatarEmoji}</span>
              <div className="min-w-0">
                <span className="pixel-font text-[13px] text-pixel-gold text-shadow-pixel tracking-wider">
                  {currentChannelName}
                </span>
                {channel.shortCode && (
                  <span className="pixel-font text-[9px] text-text-muted ml-1.5 opacity-60">
                    #{channel.shortCode}
                  </span>
                )}
                {channel.description && (
                  <span className="pixel-font text-[10px] text-text-muted ml-2 hidden lg:inline">
                    {currentChannelDesc}
                  </span>
                )}
              </div>
            </div>
            <div className="flex items-center gap-1.5 shrink-0">
              <span className="inline-block w-2 h-2 rounded-full bg-pixel-green animate-biolum" />
              <span className="pixel-font text-[11px] text-pixel-green">
                {t("channel.online_count", { count: channel.memberCount ?? onlineCount })}
              </span>
            </div>
          </div>
          {allChannels.length > 0 && (
            <div className="flex gap-1 overflow-x-auto lobby-scrollbar pb-1">
              {allChannels.map((ch) => (
                <button
                  key={ch.id}
                  onClick={() => onSelectChannel?.(ch.id)}
                  className={`shrink-0 px-2 py-1 pixel-font text-[10px] cursor-pointer transition-all ${
                    (activeChannelId || channel.id) === ch.id
                      ? "text-pixel-gold pixel-border-gold bg-pixel-gold/10"
                      : "text-text-muted pixel-border hover:text-text-secondary hover:bg-ocean-light/10"
                  }`}
                  style={{ borderRadius: "2px" }}
                >
                  {ch.avatarEmoji} {(ch.id === "lobby-default" ? t("channel.lobby_name") : ch.name).replace(/^[^\s]+\s/, "")}
                </button>
              ))}
              <button
                onClick={() => setShowBrowser(true)}
                className="shrink-0 px-2 py-1 pixel-font text-[10px] text-biolum pixel-border hover:bg-biolum/10 cursor-pointer transition-all"
                style={{ borderRadius: "2px" }}
              >
                {t("channel.browser.discover")}
              </button>
            </div>
          )}
        </div>

        <div
          ref={scrollRef}
          className="flex-1 overflow-y-auto lobby-scrollbar px-3 py-2 space-y-1"
          style={{ background: "rgba(6, 13, 26, 0.6)" }}
        >
          {loading && (
            <div className="flex items-center justify-center h-full opacity-40">
              <span className="pixel-font text-[12px] text-text-secondary animate-pulse">
                {t("channel.chat.loading")}
              </span>
            </div>
          )}
          {!loading && messages.length === 0 && (
            <div className="flex flex-col items-center justify-center h-full opacity-40">
              <span className="text-3xl mb-2">{channel.avatarEmoji}</span>
              <p className="pixel-font text-[12px] text-text-secondary text-center">
                {t("channel.chat.empty.line1")}
                <br />
                {t("channel.chat.empty.line2")}
              </p>
            </div>
          )}
          {!loading &&
            messages.map((msg) => {
              const style = getSenderStyle(msg.senderId, entities);
              const senderName = t(`entity.${msg.senderId}.name`, {}, msg.senderName);
              return (
                <div
                  key={msg.id}
                  className="group py-1 px-2 rounded-sm hover:bg-ocean-light/8 transition-colors"
                >
                  <div className="flex items-baseline gap-1.5 flex-wrap">
                    <span className="pixel-font text-[10px] text-text-muted/40 shrink-0 tabular-nums">
                      {formatTime(msg.createdAt)}
                    </span>
                    <button
                      onClick={(e) => handleSenderClick(e, msg.senderId)}
                      className={`pixel-font text-[12px] font-bold shrink-0 cursor-pointer hover:underline ${style.color} ${style.glow}`}
                    >
                      {msg.senderEmoji} {senderName}
                    </button>
                    <span className="pixel-font text-[13px] text-text-primary/90 break-all leading-relaxed">
                      {tMsg(msg.content)}
                    </span>
                  </div>
                </div>
              );
            })}
        </div>

        <div
          className="shrink-0 flex items-center gap-2 px-3 py-2.5"
          style={{
            background: "rgba(10, 22, 40, 0.95)",
            borderTop: "3px solid var(--ocean-light)",
          }}
        >
          <span className="pixel-font text-[11px] text-pixel-green shrink-0 select-none text-shadow-pixel">
            {visitorName}»
          </span>
          <input
            ref={inputRef}
            type="text"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={handleKeyDown}
            onCompositionStart={() => {
              isComposingRef.current = true;
            }}
            onCompositionEnd={() => {
              isComposingRef.current = false;
            }}
            placeholder={t("channel.chat.placeholder", { name: currentChannelName })}
            maxLength={200}
            className="flex-1 bg-ocean-dark/60 text-[13px] text-text-primary pixel-font placeholder:text-text-secondary/30 focus:outline-none px-3 py-1.5 min-w-0 pixel-border"
            style={{ borderRadius: "2px" }}
          />
          <button
            onClick={handleSend}
            disabled={!input.trim()}
            className="pixel-font text-[11px] text-pixel-gold px-3 py-1.5 pixel-border-gold hover:bg-pixel-gold/10 disabled:opacity-30 disabled:cursor-not-allowed transition-all cursor-pointer shrink-0"
            style={{ borderRadius: "2px" }}
          >
            {t("chat.send")}
          </button>
        </div>
      </div>

      {showBrowser && (
        <ChannelBrowser
          channels={allChannels}
          activeChannelId={activeChannelId || channel.id}
          onSelect={(id) => {
            onSelectChannel?.(id);
            setShowBrowser(false);
          }}
          onJoin={(id) => {
            onJoinChannel?.(id);
          }}
          onJoinByCode={onJoinChannelByCode}
          onCreate={onCreateChannel}
          onClose={() => setShowBrowser(false)}
        />
      )}

      {selectedProfile && (
        <>
          <div
            className="fixed inset-0 z-40"
            onClick={() => setSelectedProfile(null)}
          />
          <div
            className="fixed z-50"
            style={{ left: profilePosition.x, top: profilePosition.y }}
          >
            <ProfileCard entity={selectedProfile} />
          </div>
        </>
      )}
    </>
  );
}
