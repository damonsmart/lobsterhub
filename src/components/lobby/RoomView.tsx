"use client";

import { useState, useRef, useEffect } from "react";
import { motion, AnimatePresence } from "framer-motion";
import type { LobbyEntity, Room, ChatMessage } from "@/lib/lobby-types";
import { useLanguage } from "@/contexts/LanguageContext";
import { LobsterAvatar } from "./LobsterAvatar";

interface RoomViewProps {
  room: Room;
  entities: LobbyEntity[];
  onLeave: () => void;
  onEntitySelect: (entity: LobbyEntity) => void;
}

export function RoomView({
  room,
  entities,
  onLeave,
  onEntitySelect,
}: RoomViewProps) {
  const { t, tMsg } = useLanguage();
  const roomName = t(`room.${room.id}.name`, {}, room.name);
  const roomDescription = t(`room.${room.id}.description`, {}, room.description);

  const [messages, setMessages] = useState<ChatMessage[]>([
    {
      id: "sys-1",
      role: "assistant",
      content: t("room.welcome", { name: roomName, description: roomDescription }),
      timestamp: new Date().toISOString(),
    },
  ]);
  const [input, setInput] = useState("");
  const scrollRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    scrollRef.current?.scrollTo({
      top: scrollRef.current.scrollHeight,
      behavior: "smooth",
    });
  }, [messages]);

  const handleSend = () => {
    const trimmed = input.trim();
    if (!trimmed) return;
    setMessages((prev) => [
      ...prev,
      {
        id: `msg-${Date.now()}`,
        role: "user",
        content: trimmed,
        timestamp: new Date().toISOString(),
      },
    ]);
    setInput("");
  };

  const themeGradient: Record<string, string> = {
    cozy: "from-amber-950/30 via-ocean-deep to-ocean-deep",
    neon: "from-purple-950/30 via-ocean-deep to-ocean-deep",
    warm: "from-orange-950/20 via-ocean-deep to-ocean-deep",
  };

  const gradient =
    themeGradient[room.theme || ""] || "from-ocean-dark via-ocean-deep to-ocean-deep";

  return (
    <AnimatePresence>
      <motion.div
        key="room-view"
        initial={{ opacity: 0, scale: 0.96 }}
        animate={{ opacity: 1, scale: 1 }}
        exit={{ opacity: 0, scale: 0.96 }}
        transition={{ type: "spring", stiffness: 300, damping: 28 }}
        className={`fixed inset-0 z-40 bg-gradient-to-b ${gradient} flex flex-col`}
      >
        <div className="flex items-center justify-between px-4 py-3 border-b border-ocean-light/10">
          <div className="flex items-center gap-2.5">
            <span className="text-xl">{room.name.split(" ")[0]}</span>
            <div>
              <h2 className="font-bold text-text-primary text-sm">
                {roomName}
              </h2>
              <p className="text-[11px] text-text-muted">
                {t("room.occupants", { current: entities.length, max: room.maxOccupants })}
              </p>
            </div>
          </div>
          <button
            onClick={onLeave}
            className="px-3 py-1.5 rounded-lg text-xs text-text-secondary bg-ocean-mid/30 border border-ocean-light/15 hover:border-lobster/30 hover:text-lobster transition-all cursor-pointer"
          >
            {t("room.leave")}
          </button>
        </div>

        <div className="flex flex-1 min-h-0">
          <div className="hidden md:block w-48 border-r border-ocean-light/10 p-3 overflow-y-auto">
            <p className="text-[10px] text-text-muted uppercase tracking-wider mb-2">
              {t("room.members")}
            </p>
            {entities.length === 0 && (
              <p className="text-xs text-text-muted/50 mt-4 text-center">
                {t("room.empty_members")}
              </p>
            )}
            {entities.map((entity) => (
              <button
                key={entity.id}
                onClick={() => onEntitySelect(entity)}
                className="w-full flex items-center gap-2 px-2 py-1.5 rounded-lg hover:bg-ocean-mid/30 transition-colors text-left cursor-pointer"
              >
                <span className="text-lg">{entity.avatarEmoji}</span>
                <span className="text-xs text-text-primary truncate">
                  {t(`entity.${entity.id}.name`, {}, entity.name)}
                </span>
              </button>
            ))}
          </div>

          <div className="flex-1 flex flex-col min-w-0">
            <div className="relative h-32 sm:h-40 border-b border-ocean-light/10 overflow-hidden">
              <div className="absolute inset-0">
                {[...Array(6)].map((_, i) => (
                  <div
                    key={i}
                    className="lobby-bubble-particle absolute"
                    style={{
                      left: `${15 + i * 14}%`,
                      animationDelay: `${i * 0.7}s`,
                      animationDuration: `${3 + Math.random() * 2}s`,
                    }}
                  />
                ))}
              </div>

              {entities.map((entity) => (
                <LobsterAvatar
                  key={entity.id}
                  entity={{
                    ...entity,
                    name: t(`entity.${entity.id}.name`, {}, entity.name),
                    x: 20 + (entities.indexOf(entity) * 60) / Math.max(entities.length, 1),
                    y: 50,
                  }}
                  onSelect={onEntitySelect}
                />
              ))}

              {entities.length === 0 && (
                <div className="absolute inset-0 flex items-center justify-center">
                  <p className="text-sm text-text-muted/40">
                    {t("room.empty_room")}
                  </p>
                </div>
              )}
            </div>

            <div
              ref={scrollRef}
              className="flex-1 overflow-y-auto px-4 py-3 space-y-2.5 lobby-scrollbar"
            >
              {messages.map((msg) => (
                <motion.div
                  key={msg.id}
                  initial={{ opacity: 0, y: 6 }}
                  animate={{ opacity: 1, y: 0 }}
                  className={`flex ${msg.role === "user" ? "justify-end" : "justify-start"}`}
                >
                  <div
                    className={`
                      max-w-[75%] px-3 py-2 rounded-2xl text-sm leading-relaxed
                      ${
                        msg.role === "user"
                          ? "bg-biolum/15 text-text-primary rounded-br-md border border-biolum/10"
                          : "bg-ocean-mid/30 text-text-secondary rounded-bl-md border border-ocean-light/10"
                      }
                    `}
                  >
                    {msg.role === "assistant" ? tMsg(msg.content) : msg.content}
                  </div>
                </motion.div>
              ))}
            </div>

            <div className="px-3 py-3 border-t border-ocean-light/10">
              <div className="flex gap-2">
                <input
                  type="text"
                  value={input}
                  onChange={(e) => setInput(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" && !e.nativeEvent.isComposing)
                      handleSend();
                  }}
                  placeholder={t("room.placeholder")}
                  className="flex-1 px-4 py-2.5 rounded-xl bg-ocean-mid/30 border border-ocean-light/15 text-sm text-text-primary placeholder:text-text-muted/50 focus:outline-none focus:border-biolum/30 transition-all"
                />
                <button
                  onClick={handleSend}
                  disabled={!input.trim()}
                  className="px-4 py-2.5 rounded-xl bg-biolum/15 text-biolum border border-biolum/20 text-sm font-medium hover:bg-biolum/25 disabled:opacity-30 disabled:cursor-not-allowed transition-all cursor-pointer"
                >
                  {t("chat.send")}
                </button>
              </div>
            </div>
          </div>
        </div>
      </motion.div>
    </AnimatePresence>
  );
}
