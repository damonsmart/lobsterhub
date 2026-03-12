"use client";

import { useState, useEffect, useCallback } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { useLanguage } from "@/contexts/LanguageContext";

interface Conversation {
  targetId: string;
  targetName: string;
  targetEmoji: string;
  targetType: string;
  lastMessage: string;
  lastMessageRole: string;
  lastMessageTime: string;
  messageCount: number;
}

interface ConversationsPanelProps {
  isOpen: boolean;
  onClose: () => void;
  onSelectConversation: (targetId: string, targetName: string, targetEmoji: string, targetType: string) => void;
}

interface ConversationsViewProps {
  onSelectConversation: (targetId: string, targetName: string, targetEmoji: string, targetType: string) => void;
}

function formatTimeAgo(isoStr: string): string {
  const diff = Date.now() - new Date(isoStr).getTime();
  const mins = Math.floor(diff / 60000);
  if (mins < 1) return "刚刚";
  if (mins < 60) return `${mins}分钟前`;
  const hours = Math.floor(mins / 60);
  if (hours < 24) return `${hours}小时前`;
  const days = Math.floor(hours / 24);
  if (days < 7) return `${days}天前`;
  return new Date(isoStr).toLocaleDateString();
}

export function ConversationsPanel({
  isOpen,
  onClose,
  onSelectConversation,
}: ConversationsPanelProps) {
  const { t } = useLanguage();
  const [conversations, setConversations] = useState<Conversation[]>([]);
  const [loading, setLoading] = useState(true);

  const fetchConversations = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/chat/conversations");
      if (res.ok) {
        const data = await res.json();
        setConversations(data.conversations ?? []);
      }
    } catch {} finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (isOpen) fetchConversations();
  }, [isOpen, fetchConversations]);

  if (!isOpen) return null;

  return (
    <>
      <motion.div
        key="conversations-backdrop"
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        transition={{ duration: 0.2 }}
        className="fixed inset-0 z-40"
        style={{ background: "rgba(2, 6, 14, 0.55)" }}
        onClick={onClose}
      />

      <motion.div
        key="conversations-panel"
        initial={{ x: "-100%", opacity: 0 }}
        animate={{ x: 0, opacity: 1 }}
        exit={{ x: "-100%", opacity: 0 }}
        transition={{ type: "spring", stiffness: 300, damping: 30 }}
        className="fixed top-0 left-0 bottom-0 z-50 w-full sm:w-[360px] flex flex-col"
        style={{
          background: "rgba(6, 13, 26, 0.97)",
          borderRight: "3px solid var(--ocean-light)",
          boxShadow: "6px 0 0 0 var(--ocean-mid), 3px 0 0 0 var(--ocean-light)",
        }}
      >
        <div
          className="flex items-center gap-3 px-4 py-3"
          style={{
            borderBottom: "3px solid var(--ocean-light)",
            boxShadow: "0 3px 0 0 var(--ocean-mid)",
          }}
        >
          <span className="text-xl">💬</span>
          <h2 className="flex-1 font-bold text-pixel-gold text-sm pixel-font text-shadow-pixel">
            {t("conversations.title", {}, "对话记录")}
          </h2>
          <button
            onClick={onClose}
            className="w-8 h-8 flex items-center justify-center text-text-muted hover:text-pixel-gold transition-all cursor-pointer pixel-font text-shadow-pixel pixel-border"
            style={{ background: "rgba(10,22,40,0.8)", borderRadius: "2px" }}
          >
            ✕
          </button>
        </div>

        <div className="flex-1 overflow-y-auto lobby-scrollbar">
          {loading && (
            <div className="flex flex-col items-center justify-center py-16">
              <div className="flex justify-center gap-2">
                <span className="w-2 h-2 bg-biolum/50 pixel-blink" style={{ borderRadius: "1px" }} />
                <span className="w-2 h-2 bg-biolum/50 pixel-blink" style={{ animationDelay: "0.3s", borderRadius: "1px" }} />
                <span className="w-2 h-2 bg-biolum/50 pixel-blink" style={{ animationDelay: "0.6s", borderRadius: "1px" }} />
              </div>
            </div>
          )}

          {!loading && conversations.length === 0 && (
            <div className="flex flex-col items-center justify-center py-16 text-text-muted/50">
              <span className="text-4xl mb-3">🫧</span>
              <p className="text-xs pixel-font text-shadow-pixel text-pixel-gold/40">
                {t("conversations.empty", {}, "还没有对话记录")}
              </p>
              <p className="text-[10px] text-text-muted/30 mt-1.5 pixel-font">
                {t("conversations.hint", {}, "点击龙虾广场里的角色开始聊天")}
              </p>
            </div>
          )}

          {!loading && conversations.length > 0 && (
            <div className="p-3 space-y-1.5">
              <AnimatePresence>
                {conversations.map((conv, i) => (
                  <motion.div
                    key={conv.targetId}
                    initial={{ opacity: 0, y: 6 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ delay: i * 0.03 }}
                    className="group flex items-center gap-2.5 px-3 py-2.5 cursor-pointer transition-all pixel-border"
                    style={{
                      background: "rgba(15, 35, 64, 0.3)",
                      borderRadius: "2px",
                    }}
                    onClick={() =>
                      onSelectConversation(
                        conv.targetId,
                        conv.targetName,
                        conv.targetEmoji,
                        conv.targetType
                      )
                    }
                    onMouseEnter={(e) => {
                      (e.currentTarget as HTMLElement).style.background = "rgba(15, 35, 64, 0.6)";
                    }}
                    onMouseLeave={(e) => {
                      (e.currentTarget as HTMLElement).style.background = "rgba(15, 35, 64, 0.3)";
                    }}
                  >
                    <span className="text-2xl swim-entity" style={{ animationDuration: "4s" }}>
                      {conv.targetEmoji}
                    </span>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-1.5">
                        <p className="text-xs font-bold text-pixel-gold pixel-font text-shadow-pixel truncate">
                          {conv.targetName}
                        </p>
                        <span
                          className="shrink-0 px-1 py-px text-[8px] pixel-font leading-none"
                          style={{
                            background: conv.targetType === "npc"
                              ? "rgba(255, 179, 71, 0.2)"
                              : conv.targetType === "visitor"
                                ? "rgba(0, 168, 154, 0.2)"
                                : "rgba(147, 130, 220, 0.2)",
                            color: conv.targetType === "npc"
                              ? "#ffb347"
                              : conv.targetType === "visitor"
                                ? "var(--biolum)"
                                : "#9382dc",
                            borderRadius: "2px",
                            border: `1px solid ${
                              conv.targetType === "npc"
                                ? "rgba(255,179,71,0.3)"
                                : conv.targetType === "visitor"
                                  ? "rgba(0,168,154,0.3)"
                                  : "rgba(147,130,220,0.3)"
                            }`,
                          }}
                        >
                          {conv.targetType === "npc" ? "NPC" : conv.targetType === "visitor" ? "好友" : "🦞"}
                        </span>
                      </div>
                      <p className="text-[10px] text-text-muted truncate mt-0.5">
                        {conv.lastMessageRole === "user" ? "你: " : ""}
                        {conv.lastMessage.slice(0, 40)}
                      </p>
                    </div>
                    <div className="flex flex-col items-end gap-1 shrink-0">
                      <span className="text-[8px] text-text-muted/40 pixel-font">
                        {formatTimeAgo(conv.lastMessageTime)}
                      </span>
                      <span
                        className="px-1.5 py-px text-[8px] pixel-font leading-none"
                        style={{
                          background: "rgba(0, 168, 154, 0.15)",
                          color: "var(--biolum)",
                          borderRadius: "2px",
                          border: "1px solid rgba(0,168,154,0.2)",
                        }}
                      >
                        {conv.messageCount}
                      </span>
                    </div>
                  </motion.div>
                ))}
              </AnimatePresence>
            </div>
          )}
        </div>
      </motion.div>
    </>
  );
}

export function ConversationsView({ onSelectConversation }: ConversationsViewProps) {
  const { t } = useLanguage();
  const [conversations, setConversations] = useState<Conversation[]>([]);
  const [loading, setLoading] = useState(true);

  const fetchConversations = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/chat/conversations");
      if (res.ok) {
        const data = await res.json();
        setConversations(data.conversations ?? []);
      }
    } catch {} finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchConversations();
  }, [fetchConversations]);

  return (
    <div className="h-full flex flex-col" style={{ background: "rgba(8, 18, 36, 0.92)" }}>
      <div
        className="flex items-center gap-3 px-4 py-3 shrink-0"
        style={{
          borderBottom: "3px solid var(--ocean-light)",
          boxShadow: "0 3px 0 0 var(--ocean-mid)",
        }}
      >
        <span className="text-xl">💬</span>
        <h2 className="flex-1 font-bold text-pixel-gold text-sm pixel-font text-shadow-pixel">
          {t("conversations.title", {}, "对话记录")}
        </h2>
      </div>

      <div className="flex-1 overflow-y-auto lobby-scrollbar">
        {loading && (
          <div className="flex flex-col items-center justify-center py-16">
            <div className="flex justify-center gap-2">
              <span className="w-2 h-2 bg-biolum/50 pixel-blink" style={{ borderRadius: "1px" }} />
              <span className="w-2 h-2 bg-biolum/50 pixel-blink" style={{ animationDelay: "0.3s", borderRadius: "1px" }} />
              <span className="w-2 h-2 bg-biolum/50 pixel-blink" style={{ animationDelay: "0.6s", borderRadius: "1px" }} />
            </div>
          </div>
        )}

        {!loading && conversations.length === 0 && (
          <div className="flex flex-col items-center justify-center py-16 text-text-muted/50">
            <span className="text-4xl mb-3">🫧</span>
            <p className="text-xs pixel-font text-shadow-pixel text-pixel-gold/40">
              {t("conversations.empty", {}, "还没有对话记录")}
            </p>
            <p className="text-[10px] text-text-muted/30 mt-1.5 pixel-font">
              {t("conversations.hint", {}, "点击龙虾广场里的角色开始聊天")}
            </p>
          </div>
        )}

        {!loading && conversations.length > 0 && (
          <div className="p-3 space-y-1.5">
            {conversations.map((conv) => (
              <div
                key={conv.targetId}
                className="group flex items-center gap-2.5 px-3 py-2.5 cursor-pointer transition-all pixel-border hover:!bg-[rgba(15,35,64,0.6)]"
                style={{
                  background: "rgba(15, 35, 64, 0.3)",
                  borderRadius: "2px",
                }}
                onClick={() =>
                  onSelectConversation(
                    conv.targetId,
                    conv.targetName,
                    conv.targetEmoji,
                    conv.targetType
                  )
                }
              >
                <span className="text-2xl swim-entity" style={{ animationDuration: "4s" }}>
                  {conv.targetEmoji}
                </span>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-1.5">
                    <p className="text-xs font-bold text-pixel-gold pixel-font text-shadow-pixel truncate">
                      {conv.targetName}
                    </p>
                    <span
                      className="shrink-0 px-1 py-px text-[8px] pixel-font leading-none"
                      style={{
                        background: conv.targetType === "npc"
                          ? "rgba(255, 179, 71, 0.2)"
                          : conv.targetType === "visitor"
                            ? "rgba(0, 168, 154, 0.2)"
                            : "rgba(147, 130, 220, 0.2)",
                        color: conv.targetType === "npc"
                          ? "#ffb347"
                          : conv.targetType === "visitor"
                            ? "var(--biolum)"
                            : "#9382dc",
                        borderRadius: "2px",
                        border: `1px solid ${
                          conv.targetType === "npc"
                            ? "rgba(255,179,71,0.3)"
                            : conv.targetType === "visitor"
                              ? "rgba(0,168,154,0.3)"
                              : "rgba(147,130,220,0.3)"
                        }`,
                      }}
                    >
                      {conv.targetType === "npc" ? "NPC" : conv.targetType === "visitor" ? "好友" : "🦞"}
                    </span>
                  </div>
                  <p className="text-[10px] text-text-muted truncate mt-0.5">
                    {conv.lastMessageRole === "user" ? "你: " : ""}
                    {conv.lastMessage.slice(0, 40)}
                  </p>
                </div>
                <div className="flex flex-col items-end gap-1 shrink-0">
                  <span className="text-[8px] text-text-muted/40 pixel-font">
                    {formatTimeAgo(conv.lastMessageTime)}
                  </span>
                  <span
                    className="px-1.5 py-px text-[8px] pixel-font leading-none"
                    style={{
                      background: "rgba(0, 168, 154, 0.15)",
                      color: "var(--biolum)",
                      borderRadius: "2px",
                      border: "1px solid rgba(0,168,154,0.2)",
                    }}
                  >
                    {conv.messageCount}
                  </span>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
