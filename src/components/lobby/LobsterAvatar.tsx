"use client";

import { motion } from "framer-motion";
import type { LobbyEntity } from "@/lib/lobby-types";
import { ChatBubble } from "./ChatBubble";
import { ProfileCard } from "./ProfileCard";

interface LobsterAvatarProps {
  entity: LobbyEntity;
  isSelf?: boolean;
  onSelect: (entity: LobbyEntity) => void;
  swimDelay?: number;
}

const typeStyles: Record<
  LobbyEntity["type"],
  { glow: string; ring: string; opacity: string; glowFilter: string }
> = {
  lobster: {
    glow: "hover:drop-shadow-[0_0_12px_rgba(232,93,74,0.5)]",
    ring: "ring-lobster/30",
    opacity: "",
    glowFilter: "drop-shadow(0 0 6px rgba(232,93,74,0.35))",
  },
  npc: {
    glow: "hover:drop-shadow-[0_0_14px_rgba(0,229,204,0.5)]",
    ring: "ring-biolum/40",
    opacity: "",
    glowFilter: "drop-shadow(0 0 8px rgba(0,229,204,0.4))",
  },
  visitor: {
    glow: "hover:drop-shadow-[0_0_8px_rgba(138,164,190,0.3)]",
    ring: "ring-text-secondary/20",
    opacity: "opacity-80",
    glowFilter: "drop-shadow(0 0 4px rgba(138,164,190,0.2))",
  },
};

function getSwimAnimationClass(state: LobbyEntity["state"]): string {
  switch (state) {
    case "walking":
      return "lobby-walk-bounce";
    case "talking":
      return "lobby-talk-wiggle";
    default:
      return "lobby-swim-idle";
  }
}

function isBridgeLobster(entity: LobbyEntity): boolean {
  if (entity.type !== "lobster") return false;
  return !entity.id.startsWith("vu_") && !entity.id.startsWith("npc_");
}

export function LobsterAvatar({ entity, isSelf, onSelect, swimDelay = 0 }: LobsterAvatarProps) {
  const style = typeStyles[entity.type];
  const swimClass = getSwimAnimationClass(entity.state);
  const isBridge = isBridgeLobster(entity);

  return (
    <motion.div
      layout
      animate={{
        left: `${entity.x}%`,
        top: `${entity.y}%`,
      }}
      transition={{ type: "spring", stiffness: 120, damping: 20, mass: 0.8 }}
      className="absolute -translate-x-1/2 -translate-y-1/2 z-10 hover:z-40 swim-entity"
      style={{
        left: `${entity.x}%`,
        top: `${entity.y}%`,
        animationDelay: `${swimDelay}s`,
        animationDuration: `${4.5 + (swimDelay % 2)}s`,
        filter: isSelf ? "drop-shadow(0 0 10px rgba(64,216,112,0.5))" : style.glowFilter,
      }}
    >
      <div className="relative flex flex-col items-center">
        {entity.bubble && (
          <ChatBubble
            text={entity.bubble.text}
            expiresAt={entity.bubble.expiresAt}
          />
        )}

        <motion.button
          onClick={() => onSelect(entity)}
          whileHover={{ scale: 1.15 }}
          whileTap={{ scale: 0.95 }}
          className={`
            relative cursor-pointer select-none
            transition-all duration-200
            ${style.glow} ${style.opacity}
            group
          `}
        >
          <span
            className={`
              text-3xl sm:text-4xl block
              ${swimClass}
            `}
            style={{
              transform:
                entity.direction === "left" ? "scaleX(-1)" : "scaleX(1)",
            }}
          >
            {entity.avatarEmoji}
          </span>

          <div className="entity-bubble-trail" />

          {entity.type === "npc" && (
            <div className="absolute -inset-1.5 rounded-full border border-biolum/20 animate-biolum pointer-events-none" />
          )}

          {isBridge && (
            <span
              className="absolute -bottom-0.5 -left-1 text-[8px] pointer-events-none select-none"
              style={{ animation: "bridge-sparkle 2s ease-in-out infinite", opacity: 0.8 }}
            >
              ✨
            </span>
          )}

          <div className="absolute -top-1 -right-1 pointer-events-none">
            <span
              className={`
                block w-2.5 h-2.5
                ${entity.isOnline
                  ? "bg-pixel-green shadow-[0_0_6px_rgba(64,216,112,0.6)]"
                  : "bg-text-muted/30"
                }
              `}
              style={{ borderRadius: "1px" }}
            />
          </div>

          <div className="absolute top-full left-1/2 -translate-x-1/2 mt-1 opacity-0 group-hover:opacity-100 transition-opacity duration-200 pointer-events-none z-50">
            <ProfileCard entity={entity} compact />
          </div>
        </motion.button>

        <span className="mt-0.5 text-[11px] font-bold text-pixel-gold whitespace-nowrap pointer-events-none select-none text-shadow-pixel pixel-font">
          {entity.name}
        </span>
        {entity.level && entity.level > 0 && (
          <span className="text-[9px] font-bold text-pixel-green pixel-font pointer-events-none select-none" style={{ letterSpacing: "0.5px" }}>
            Lv.{entity.level}
          </span>
        )}
        {isSelf && (
          <span className="text-[9px] font-bold text-pixel-green pixel-font pointer-events-none select-none" style={{ letterSpacing: "1px" }}>
            ▼ YOU
          </span>
        )}
      </div>
    </motion.div>
  );
}
