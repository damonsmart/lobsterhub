"use client";

import { useState, useRef, useEffect, useCallback } from "react";
import type { PublicChatMsg, LobbyEntity } from "@/lib/lobby-types";
import { useLanguage } from "@/contexts/LanguageContext";
import { ProfileCard } from "./ProfileCard";

interface PublicChatBarProps {
  messages: PublicChatMsg[];
  onSend: (message: string) => void;
  visitorName: string;
  onlineCount: number;
  entities: Map<string, LobbyEntity>;
}

const senderColor: Record<PublicChatMsg["senderType"], string> = {
  npc: "text-biolum",
  lobster: "text-pixel-gold",
  visitor: "text-text-primary",
};

const senderGlow: Record<PublicChatMsg["senderType"], string> = {
  npc: "drop-shadow-[0_0_4px_rgba(0,229,204,0.4)]",
  lobster: "drop-shadow-[0_0_4px_rgba(240,192,64,0.3)]",
  visitor: "",
};

function formatTime(ts: number): string {
  const d = new Date(ts);
  return `${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`;
}

export function PublicChatBar({
  messages,
  onSend,
  visitorName,
  onlineCount,
  entities,
}: PublicChatBarProps) {
  const { t, tMsg } = useLanguage();
  const [input, setInput] = useState("");
  const [collapsed, setCollapsed] = useState(false);
  const [selectedProfile, setSelectedProfile] = useState<LobbyEntity | null>(null);
  const [profilePosition, setProfilePosition] = useState<{ x: number; y: number }>({ x: 0, y: 0 });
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

  return (
    <>
      <div className="hidden md:flex flex-col h-full">
        <div
          className="shrink-0 flex items-center justify-between px-4 py-2.5"
          style={{
            background: "rgba(10, 22, 40, 0.95)",
            borderBottom: "3px solid var(--ocean-light)",
          }}
        >
          <div className="flex items-center gap-2">
            <span className="text-lg">💬</span>
            <span className="pixel-font text-[13px] text-pixel-gold text-shadow-pixel tracking-wider">
              {t("chat.title")}
            </span>
          </div>
          <div className="flex items-center gap-1.5">
            <span
              className="inline-block w-2 h-2 rounded-full bg-pixel-green animate-biolum"
            />
            <span className="pixel-font text-[11px] text-pixel-green">
              {t("lobby.online", { count: onlineCount })}
            </span>
          </div>
        </div>

        <div
          ref={scrollRef}
          className="flex-1 overflow-y-auto lobby-scrollbar px-3 py-2 space-y-1"
          style={{ background: "rgba(6, 13, 26, 0.6)" }}
        >
          {messages.length === 0 && (
            <div className="flex flex-col items-center justify-center h-full opacity-40">
              <span className="text-3xl mb-2">🌊</span>
              <p className="pixel-font text-[12px] text-text-secondary text-center">
                {t("chat.empty.line1")}
                <br />
                {t("chat.empty.line2")}
              </p>
            </div>
          )}
          {messages.map((msg) => (
            <div
              key={msg.id}
              className="group py-1 px-2 rounded-sm hover:bg-ocean-light/8 transition-colors"
            >
              <div className="flex items-baseline gap-1.5 flex-wrap">
                <span className="pixel-font text-[10px] text-text-muted/40 shrink-0 tabular-nums">
                  {formatTime(msg.timestamp)}
                </span>
                <button
                  onClick={(e) => handleSenderClick(e, msg.senderId)}
                  className={`pixel-font text-[12px] font-bold shrink-0 cursor-pointer hover:underline ${senderColor[msg.senderType]} ${senderGlow[msg.senderType]}`}
                >
                  {msg.senderEmoji} {t(`entity.${msg.senderId}.name`, {}, msg.senderName)}
                </button>
                <span className="pixel-font text-[13px] text-text-primary/90 break-all leading-relaxed">
                  {tMsg(msg.content)}
                </span>
              </div>
            </div>
          ))}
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
            onCompositionStart={() => { isComposingRef.current = true; }}
            onCompositionEnd={() => { isComposingRef.current = false; }}
            placeholder={t("chat.placeholder")}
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

      <div className="md:hidden fixed bottom-4 right-4 z-40">
        {collapsed && (
          <button
            onClick={() => setCollapsed(false)}
            className="pixel-panel-gold w-12 h-12 flex items-center justify-center cursor-pointer"
            style={{ borderRadius: "2px" }}
          >
            <span className="text-xl">💬</span>
          </button>
        )}
      </div>

      {!collapsed && (
        <div className="md:hidden fixed inset-x-0 bottom-0 z-40 flex flex-col"
          style={{ height: "55vh", maxHeight: "420px" }}
        >
          <div
            className="shrink-0 flex items-center justify-between px-3 py-2"
            style={{
              background: "rgba(10, 22, 40, 0.98)",
              borderTop: "3px solid var(--pixel-gold)",
            }}
          >
            <div className="flex items-center gap-2">
              <span className="text-base">💬</span>
              <span className="pixel-font text-[12px] text-pixel-gold text-shadow-pixel">
                {t("chat.title")}
              </span>
              <span className="pixel-font text-[10px] text-pixel-green ml-1">
                {t("lobby.online", { count: onlineCount })}
              </span>
            </div>
            <button
              onClick={() => setCollapsed(true)}
              className="pixel-font text-[11px] text-text-secondary hover:text-text-primary cursor-pointer px-2 py-0.5"
            >
              {t("chat.collapse")}
            </button>
          </div>

          <div
            ref={collapsed ? undefined : scrollRef}
            className="flex-1 overflow-y-auto lobby-scrollbar px-3 py-2 space-y-0.5"
            style={{ background: "rgba(6, 13, 26, 0.95)" }}
          >
            {messages.length === 0 && (
              <p className="pixel-font text-[11px] text-text-secondary/50 text-center py-6">
                {t("chat.empty.mobile")}
              </p>
            )}
            {messages.map((msg) => (
              <div key={msg.id} className="py-0.5 px-1">
                <span className="pixel-font text-[10px] text-text-muted/40 mr-1">
                  {formatTime(msg.timestamp)}
                </span>
                <button
                  onClick={(e) => handleSenderClick(e, msg.senderId)}
                  className={`pixel-font text-[11px] cursor-pointer hover:underline ${senderColor[msg.senderType]}`}
                >
                  {msg.senderEmoji} {t(`entity.${msg.senderId}.name`, {}, msg.senderName)}
                </button>
                <span className="pixel-font text-[12px] text-text-primary/90 ml-1">
                  {tMsg(msg.content)}
                </span>
              </div>
            ))}
          </div>

          <div
            className="shrink-0 flex items-center gap-2 px-3 py-2"
            style={{
              background: "rgba(10, 22, 40, 0.98)",
              borderTop: "2px solid var(--ocean-light)",
            }}
          >
            <span className="pixel-font text-[10px] text-pixel-green shrink-0">
              {visitorName}»
            </span>
            <input
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={handleKeyDown}
              onCompositionStart={() => { isComposingRef.current = true; }}
              onCompositionEnd={() => { isComposingRef.current = false; }}
              placeholder={t("chat.placeholder")}
              maxLength={200}
              className="flex-1 bg-ocean-dark/60 text-[12px] text-text-primary pixel-font placeholder:text-text-secondary/30 focus:outline-none px-2 py-1 min-w-0 pixel-border"
              style={{ borderRadius: "2px" }}
            />
            <button
              onClick={handleSend}
              disabled={!input.trim()}
              className="pixel-font text-[10px] text-pixel-gold px-2 py-1 pixel-border-gold hover:bg-pixel-gold/10 disabled:opacity-30 disabled:cursor-not-allowed transition-all cursor-pointer shrink-0"
              style={{ borderRadius: "2px" }}
            >
              {t("chat.send")}
            </button>
          </div>
        </div>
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
