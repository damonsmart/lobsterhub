"use client";

import { useState, useRef, useEffect } from "react";
import type { Channel } from "@/hooks/useChannels";
import { useLanguage } from "@/contexts/LanguageContext";

interface ChannelSidebarProps {
  channels: Channel[];
  activeChannelId: string;
  onSelect: (channelId: string) => void;
  onCreate: (name: string, description: string, type: "public" | "private", avatarEmoji: string) => void;
  onConversationsClick?: () => void;
  conversationsActive?: boolean;
}

const EMOJI_GRID = [
  "🌊", "🔥", "⚡", "🎮", "🎵", "📚", "🍕", "🎯",
  "🌙", "☀️", "🌈", "🍀", "💎", "🎪", "🚀", "🦞",
  "🐙", "🐠", "🦈", "🐚", "🏖️", "⛵", "🗿", "🎭",
  "💬", "🧪", "🎨", "🏴‍☠️", "👾", "🤖", "🧠", "✨",
];

function CreateChannelModal({
  onClose,
  onCreate,
}: {
  onClose: () => void;
  onCreate: (name: string, description: string, type: "public" | "private", avatarEmoji: string) => void;
}) {
  const { t } = useLanguage();
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [type, setType] = useState<"public" | "private">("public");
  const [emoji, setEmoji] = useState("💬");
  const [showEmojiPicker, setShowEmojiPicker] = useState(false);
  const nameRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    nameRef.current?.focus();
  }, []);

  const handleSubmit = () => {
    if (!name.trim()) return;
    onCreate(name.trim(), description.trim(), type, emoji);
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center">
      <div className="absolute inset-0 bg-black/60" onClick={onClose} />
      <div
        className="relative pixel-panel-gold p-0 w-[320px] max-w-[90vw]"
        style={{ background: "rgba(8, 18, 36, 0.98)" }}
      >
        <div
          className="px-4 py-3 flex items-center justify-between"
          style={{ borderBottom: "2px solid var(--ocean-light)" }}
        >
          <span className="pixel-font text-[13px] text-pixel-gold text-shadow-pixel">
            {t("channel.create.title")}
          </span>
          <button
            onClick={onClose}
            className="pixel-font text-[12px] text-text-muted hover:text-lobster cursor-pointer px-1"
          >
            ✕
          </button>
        </div>

        <div className="px-4 py-3 space-y-3">
          <div className="flex items-center gap-3">
            <button
              onClick={() => setShowEmojiPicker(!showEmojiPicker)}
              className="w-10 h-10 pixel-border flex items-center justify-center text-xl hover:bg-ocean-light/10 cursor-pointer transition-colors shrink-0"
              style={{ background: "rgba(6, 13, 26, 0.6)" }}
            >
              {emoji}
            </button>
            <input
              ref={nameRef}
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder={t("channel.create.name")}
              maxLength={20}
              className="flex-1 bg-ocean-dark/60 text-[13px] text-text-primary pixel-font placeholder:text-text-secondary/30 focus:outline-none px-3 py-2 min-w-0 pixel-border"
            />
          </div>

          {showEmojiPicker && (
            <div
              className="grid grid-cols-8 gap-1 p-2 pixel-border"
              style={{ background: "rgba(6, 13, 26, 0.8)" }}
            >
              {EMOJI_GRID.map((e) => (
                <button
                  key={e}
                  onClick={() => {
                    setEmoji(e);
                    setShowEmojiPicker(false);
                  }}
                  className={`w-7 h-7 flex items-center justify-center text-sm rounded-sm cursor-pointer transition-colors ${
                    emoji === e
                      ? "bg-pixel-gold/20 pixel-border-gold"
                      : "hover:bg-ocean-light/15"
                  }`}
                >
                  {e}
                </button>
              ))}
            </div>
          )}

          <input
            type="text"
            value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder={t("channel.create.description")}
              maxLength={50}
            className="w-full bg-ocean-dark/60 text-[12px] text-text-primary pixel-font placeholder:text-text-secondary/30 focus:outline-none px-3 py-2 pixel-border"
          />

          <div className="flex gap-2">
            <button
              onClick={() => setType("public")}
              className={`flex-1 pixel-font text-[11px] py-1.5 cursor-pointer transition-all ${
                type === "public"
                  ? "text-pixel-gold pixel-border-gold bg-pixel-gold/10"
                  : "text-text-muted pixel-border hover:bg-ocean-light/10"
              }`}
            >
              {t("channel.create.public")}
            </button>
            <button
              onClick={() => setType("private")}
              className={`flex-1 pixel-font text-[11px] py-1.5 cursor-pointer transition-all ${
                type === "private"
                  ? "text-pixel-gold pixel-border-gold bg-pixel-gold/10"
                  : "text-text-muted pixel-border hover:bg-ocean-light/10"
              }`}
            >
              {t("channel.create.private")}
            </button>
          </div>
        </div>

        <div
          className="px-4 py-3 flex justify-end gap-2"
          style={{ borderTop: "2px solid var(--ocean-light)" }}
        >
          <button
            onClick={onClose}
            className="pixel-font text-[11px] text-text-muted px-3 py-1.5 pixel-border hover:bg-ocean-light/10 cursor-pointer transition-colors"
          >
            {t("channel.create.cancel")}
          </button>
          <button
            onClick={handleSubmit}
            disabled={!name.trim()}
            className="pixel-font text-[11px] text-pixel-gold px-3 py-1.5 pixel-border-gold hover:bg-pixel-gold/10 disabled:opacity-30 disabled:cursor-not-allowed cursor-pointer transition-all"
          >
            {t("channel.create.submit")}
          </button>
        </div>
      </div>
    </div>
  );
}

export function ChannelSidebar({
  channels,
  activeChannelId,
  onSelect,
  onCreate,
  onConversationsClick,
  conversationsActive,
}: ChannelSidebarProps) {
  const { t } = useLanguage();
  const [showCreate, setShowCreate] = useState(false);
  const [hoveredId, setHoveredId] = useState<string | null>(null);
  const [convHovered, setConvHovered] = useState(false);

  return (
    <>
      <div
        className="hidden md:flex flex-col items-center py-2 gap-1.5 h-full overflow-y-auto lobby-scrollbar"
        style={{
          width: 52,
          background: "rgba(4, 10, 22, 0.95)",
          borderRight: "2px solid rgba(0, 229, 204, 0.08)",
        }}
      >
        {channels.map((ch) => {
          const isActive = ch.id === activeChannelId;
          return (
            <div key={ch.id} className="relative group">
              <button
                onClick={() => onSelect(ch.id)}
                onMouseEnter={() => setHoveredId(ch.id)}
                onMouseLeave={() => setHoveredId(null)}
                className={`w-9 h-9 flex items-center justify-center text-lg cursor-pointer transition-all duration-200 ${
                  isActive
                    ? "pixel-border-gold bg-pixel-gold/12 scale-110"
                    : "pixel-border hover:bg-ocean-light/12 hover:scale-105"
                }`}
                style={{ borderRadius: "2px" }}
              >
                {ch.avatarEmoji}
              </button>

              {isActive && (
                <div
                  className="absolute left-0 top-1/2 -translate-y-1/2 -translate-x-[3px] w-1 h-5 bg-pixel-gold"
                  style={{ borderRadius: "0 2px 2px 0" }}
                />
              )}

              {hoveredId === ch.id && (
                <div
                  className="absolute left-full top-1/2 -translate-y-1/2 ml-2 z-50 px-2.5 py-1.5 pixel-panel-gold whitespace-nowrap"
                  style={{
                    background: "rgba(8, 18, 36, 0.98)",
                    pointerEvents: "none",
                  }}
                >
                  <span className="pixel-font text-[11px] text-pixel-gold text-shadow-pixel">
                    {ch.id === "lobby-default" ? t("channel.lobby_name") : ch.name}
                  </span>
                  {ch.memberCount !== undefined && (
                    <span className="pixel-font text-[9px] text-text-muted ml-1.5">
                      {t("channel.member_count", { count: ch.memberCount })}
                    </span>
                  )}
                </div>
              )}
            </div>
          );
        })}

        <div
          className="mt-auto pt-2 flex flex-col items-center gap-1.5"
          style={{ borderTop: "1px solid rgba(0, 229, 204, 0.08)" }}
        >
          {onConversationsClick && (
            <div className="relative">
              <button
                onClick={onConversationsClick}
                onMouseEnter={() => setConvHovered(true)}
                onMouseLeave={() => setConvHovered(false)}
                className={`w-9 h-9 flex items-center justify-center text-lg cursor-pointer transition-all duration-200 ${
                  conversationsActive
                    ? "pixel-border-gold bg-pixel-gold/12 scale-110"
                    : "pixel-border hover:bg-ocean-light/12 hover:scale-105"
                }`}
                style={{ borderRadius: "2px" }}
              >
                💬
              </button>

              {conversationsActive && (
                <div
                  className="absolute left-0 top-1/2 -translate-y-1/2 -translate-x-[3px] w-1 h-5 bg-pixel-gold"
                  style={{ borderRadius: "0 2px 2px 0" }}
                />
              )}

              {convHovered && (
                <div
                  className="absolute left-full top-1/2 -translate-y-1/2 ml-2 z-50 px-2.5 py-1.5 pixel-panel-gold whitespace-nowrap"
                  style={{
                    background: "rgba(8, 18, 36, 0.98)",
                    pointerEvents: "none",
                  }}
                >
                  <span className="pixel-font text-[11px] text-pixel-gold text-shadow-pixel">
                    {t("conversations.title", {}, "对话记录")}
                  </span>
                </div>
              )}
            </div>
          )}

          <button
            onClick={() => setShowCreate(true)}
            className="w-9 h-9 flex items-center justify-center pixel-border text-text-muted hover:text-pixel-green hover:bg-pixel-green/10 cursor-pointer transition-all"
            style={{ borderRadius: "2px" }}
          >
            <span className="pixel-font text-[16px] leading-none">+</span>
          </button>
        </div>
      </div>

      {showCreate && (
        <CreateChannelModal
          onClose={() => setShowCreate(false)}
          onCreate={onCreate}
        />
      )}
    </>
  );
}
