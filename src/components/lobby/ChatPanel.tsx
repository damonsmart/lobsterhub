"use client";

import { useState, useRef, useEffect } from "react";
import { motion, AnimatePresence } from "framer-motion";
import type { LobbyEntity, ChatMessage } from "@/lib/lobby-types";
import { useLanguage } from "@/contexts/LanguageContext";

interface ChatPanelProps {
  target: LobbyEntity;
  messages: ChatMessage[];
  onClose: () => void;
  onSend: (text: string) => void;
  loading: boolean;
  historyLoading?: boolean;
  inline?: boolean;
}

export function ChatPanel({
  target,
  messages,
  onClose,
  onSend,
  loading,
  historyLoading,
  inline,
}: ChatPanelProps) {
  const { t, tMsg } = useLanguage();
  const [input, setInput] = useState("");
  const scrollRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const displayName = t(`entity.${target.id}.name`, {}, target.name);
  const displayPersona = target.persona
    ? t(`entity.${target.id}.persona`, {}, target.persona)
    : undefined;

  useEffect(() => {
    scrollRef.current?.scrollTo({
      top: scrollRef.current.scrollHeight,
      behavior: "smooth",
    });
  }, [messages]);

  useEffect(() => {
    const timer = setTimeout(() => inputRef.current?.focus(), 300);
    return () => clearTimeout(timer);
  }, []);

  const handleSend = () => {
    const trimmed = input.trim();
    if (!trimmed || loading) return;
    onSend(trimmed);
    setInput("");
  };

  const panelContent = (
    <>
      <div
        className="flex items-center gap-3 px-4 py-3 shrink-0"
        style={{
          borderBottom: "3px solid var(--ocean-light)",
          boxShadow: "0 3px 0 0 var(--ocean-mid)",
        }}
      >
        <span className="text-2xl swim-entity" style={{ animationDuration: "3s" }}>{target.avatarEmoji}</span>
        <div className="flex-1 min-w-0">
          <h3 className="font-bold text-pixel-gold truncate text-sm pixel-font text-shadow-pixel">
            {displayName}
          </h3>
          {displayPersona && (
            <p className="text-[10px] text-text-muted truncate">
              {displayPersona}
            </p>
          )}
        </div>
        <button
          onClick={onClose}
          className="w-8 h-8 flex items-center justify-center text-text-muted hover:text-pixel-gold transition-all cursor-pointer pixel-font text-shadow-pixel pixel-border"
          style={{ background: "rgba(10,22,40,0.8)", borderRadius: "2px" }}
        >
          ✕
        </button>
      </div>

      <div
        ref={scrollRef}
        className="flex-1 overflow-y-auto px-4 py-3 space-y-3 lobby-scrollbar"
      >
        {historyLoading && messages.length === 0 && (
          <div className="flex flex-col items-center justify-center h-full text-text-muted/50">
            <span className="text-4xl mb-3 block">{target.avatarEmoji}</span>
            <div className="flex justify-center gap-2 mt-2">
              <span className="w-2 h-2 bg-biolum/50 pixel-blink" style={{ borderRadius: "1px" }} />
              <span className="w-2 h-2 bg-biolum/50 pixel-blink" style={{ animationDelay: "0.3s", borderRadius: "1px" }} />
              <span className="w-2 h-2 bg-biolum/50 pixel-blink" style={{ animationDelay: "0.6s", borderRadius: "1px" }} />
            </div>
          </div>
        )}

        {!historyLoading && messages.length === 0 && (
          <div className="flex flex-col items-center justify-center h-full text-text-muted/50">
            <span className="text-4xl mb-3 swim-entity">
              {target.avatarEmoji}
            </span>
            <p className="text-sm pixel-font text-shadow-pixel text-pixel-gold/50">
              {t("private_chat.greeting", { name: displayName })}
            </p>
          </div>
        )}

        {messages.map((msg) => (
          <motion.div
            key={msg.id}
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.2 }}
            className={`flex ${msg.role === "user" ? "justify-end" : "justify-start"}`}
          >
            <div
              className={`
                max-w-[80%] px-3 py-2 text-sm leading-relaxed
                ${
                  msg.role === "user"
                    ? "text-pixel-cream pixel-border-biolum"
                    : "text-text-primary pixel-border"
                }
              `}
              style={{
                background:
                  msg.role === "user"
                    ? "rgba(0, 168, 154, 0.15)"
                    : "rgba(15, 35, 64, 0.6)",
                borderRadius: "2px",
              }}
            >
              {msg.role === "assistant" ? tMsg(msg.content) : msg.content}
            </div>
          </motion.div>
        ))}

        {loading && (
          <div className="flex justify-start">
            <div
              className="px-4 py-2.5 pixel-border"
              style={{
                background: "rgba(15, 35, 64, 0.6)",
                borderRadius: "2px",
              }}
            >
              <div className="flex gap-2">
                <span className="w-2 h-2 bg-biolum/50 pixel-blink" style={{ borderRadius: "1px" }} />
                <span
                  className="w-2 h-2 bg-biolum/50 pixel-blink"
                  style={{ animationDelay: "0.3s", borderRadius: "1px" }}
                />
                <span
                  className="w-2 h-2 bg-biolum/50 pixel-blink"
                  style={{ animationDelay: "0.6s", borderRadius: "1px" }}
                />
              </div>
            </div>
          </div>
        )}
      </div>

      <div
        className="px-3 py-3 shrink-0"
        style={{
          borderTop: "3px solid var(--ocean-light)",
          boxShadow: "0 -3px 0 0 var(--ocean-mid)",
        }}
      >
        <div className="flex gap-2">
          <input
            ref={inputRef}
            type="text"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter" && !e.nativeEvent.isComposing)
                handleSend();
            }}
            placeholder={t("private_chat.placeholder", { name: displayName })}
            className="flex-1 px-3 py-2 text-sm text-text-primary placeholder:text-text-muted/50 focus:outline-none transition-all pixel-border"
            style={{
              background: "rgba(15, 35, 64, 0.5)",
              borderRadius: "2px",
            }}
          />
          <button
            onClick={handleSend}
            disabled={!input.trim() || loading}
            className="px-4 py-2 text-pixel-gold text-sm font-bold pixel-font text-shadow-pixel disabled:opacity-30 disabled:cursor-not-allowed transition-all cursor-pointer pixel-border-gold"
            style={{
              background: "rgba(10, 22, 40, 0.9)",
              borderRadius: "2px",
            }}
          >
            {t("chat.send")}
          </button>
        </div>
      </div>
    </>
  );

  if (inline) {
    return (
      <div
        className="h-full flex flex-col"
        style={{ background: "rgba(6, 13, 26, 0.97)" }}
      >
        {panelContent}
      </div>
    );
  }

  return (
    <AnimatePresence>
      <motion.div
        key="chat-panel"
        initial={{ x: "100%", opacity: 0 }}
        animate={{ x: 0, opacity: 1 }}
        exit={{ x: "100%", opacity: 0 }}
        transition={{ type: "spring", stiffness: 300, damping: 30 }}
        className="fixed top-0 right-0 bottom-0 z-50 w-full sm:w-[380px] flex flex-col"
        style={{
          background: "rgba(6, 13, 26, 0.97)",
          borderLeft: "3px solid var(--ocean-light)",
          boxShadow:
            "-6px 0 0 0 var(--ocean-mid), -3px 0 0 0 var(--ocean-light)",
        }}
      >
        {panelContent}
      </motion.div>
    </AnimatePresence>
  );
}
