"use client";

import { motion } from "framer-motion";
import type { Room } from "@/lib/lobby-types";
import { useLanguage } from "@/contexts/LanguageContext";

interface LobbyInfoProps {
  onlineCount: number;
  rooms: Room[];
  connected: boolean;
  onRoomClick: (room: Room) => void;
}

export function LobbyInfo({
  onlineCount,
  rooms,
  connected,
  onRoomClick,
}: LobbyInfoProps) {
  const { t } = useLanguage();
  return (
    <motion.div
      initial={{ opacity: 0, y: -20 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay: 0.2, type: "spring", stiffness: 200, damping: 25 }}
      className="absolute top-0 left-0 right-0 z-30 pointer-events-none"
    >
      <div className="mx-auto max-w-5xl px-3 py-2 flex items-center justify-between">
        <div className="flex items-center gap-3 pointer-events-auto">
          <div
            className="flex items-center gap-1.5 px-3 py-1"
            style={{
              background: "rgba(10,22,40,0.9)",
              borderRadius: "2px",
              boxShadow:
                "-3px 0 0 0 var(--pixel-gold), 3px 0 0 0 var(--pixel-gold), 0 -3px 0 0 var(--pixel-gold), 0 3px 0 0 var(--pixel-gold), -3px -3px 0 0 var(--pixel-gold), 3px -3px 0 0 var(--pixel-gold), -3px 3px 0 0 var(--pixel-gold), 3px 3px 0 0 var(--pixel-gold)",
            }}
          >
            <span className="text-lg">🦞</span>
            <h1 className="text-sm sm:text-base font-bold text-pixel-gold pixel-font text-shadow-pixel">
              {t("lobby.title")}
            </h1>
          </div>

          <div
            className="flex items-center gap-1.5 px-2 py-1 text-xs"
            style={{
              background: "rgba(10,22,40,0.85)",
              borderRadius: "2px",
              boxShadow:
                "-2px 0 0 0 var(--ocean-light), 2px 0 0 0 var(--ocean-light), 0 -2px 0 0 var(--ocean-light), 0 2px 0 0 var(--ocean-light)",
            }}
          >
            <span
              className={`w-2 h-2 ${
                connected
                  ? "bg-pixel-green shadow-[0_0_4px_rgba(64,216,112,0.5)]"
                  : "bg-amber-400 shadow-[0_0_4px_rgba(251,191,36,0.5)]"
              }`}
              style={{ borderRadius: "1px" }}
            />
            <span className="text-pixel-gold pixel-font text-shadow-pixel text-[10px]">
              {connected ? `${onlineCount} ONLINE` : "OFFLINE"}
            </span>
          </div>
        </div>

        <div className="hidden sm:flex md:hidden items-center gap-1.5 pointer-events-auto">
          {rooms.map((room) => (
            <button
              key={room.id}
              onClick={() => onRoomClick(room)}
              className="px-2.5 py-1 text-[10px] text-pixel-gold hover:text-pixel-cream pixel-font transition-all cursor-pointer text-shadow-pixel pixel-border"
              style={{
                background: "rgba(10,22,40,0.85)",
                borderRadius: "2px",
              }}
            >
              {t(`room.${room.id}.name`, {}, room.name)}
            </button>
          ))}
        </div>
      </div>
    </motion.div>
  );
}
