"use client";

import { motion } from "framer-motion";
import type { Room } from "@/lib/lobby-types";

interface RoomPortalProps {
  room: Room;
  onEnter: (room: Room) => void;
}

export function RoomPortal({ room, onEnter }: RoomPortalProps) {
  return (
    <motion.div
      animate={{
        left: `${room.portalX}%`,
        top: `${room.portalY}%`,
      }}
      className="absolute -translate-x-1/2 -translate-y-1/2 z-[5]"
      style={{ left: `${room.portalX}%`, top: `${room.portalY}%` }}
    >
      <motion.button
        onClick={() => onEnter(room)}
        whileHover={{ scale: 1.08 }}
        whileTap={{ scale: 0.96 }}
        className="relative cursor-pointer group"
      >
        <div className="relative flex flex-col items-center">
          <div
            className="lobby-portal-frame relative w-18 h-22 sm:w-22 sm:h-28 border-3 border-biolum/40 bg-gradient-to-b from-biolum/10 to-ocean-deep/70 overflow-hidden group-hover:border-biolum/70 group-hover:from-biolum/20 transition-all duration-300 pixel-border-biolum"
            style={{ borderRadius: "4px 4px 0 0" }}
          >
            <div className="absolute inset-0 lobby-portal-shimmer opacity-50 group-hover:opacity-80 transition-opacity" />

            <div className="absolute inset-0 flex items-center justify-center">
              <span className="text-3xl sm:text-4xl">
                {room.name.split(" ")[0]}
              </span>
            </div>

            <div className="absolute bottom-1 left-1/2 -translate-x-1/2">
              <span className="text-[10px] text-pixel-gold font-bold pixel-font whitespace-nowrap">
                {room.occupantCount}/{room.maxOccupants}
              </span>
            </div>
          </div>

          <div
            className="mt-1 px-2 py-0.5"
            style={{
              background: "rgba(10,22,40,0.85)",
              borderRadius: "2px",
              boxShadow:
                "-2px 0 0 0 var(--pixel-gold), 2px 0 0 0 var(--pixel-gold), 0 -2px 0 0 var(--pixel-gold), 0 2px 0 0 var(--pixel-gold)",
            }}
          >
            <span className="text-[10px] font-bold text-pixel-gold pixel-font whitespace-nowrap text-shadow-pixel">
              {room.name.split(" ").slice(1).join(" ")}
            </span>
          </div>

          <span className="mt-1 text-[8px] text-biolum/50 pixel-font opacity-0 group-hover:opacity-100 transition-opacity">
            ▶ ENTER
          </span>

          <div className="absolute -inset-4 opacity-0 group-hover:opacity-100 transition-opacity duration-300 pointer-events-none" style={{ borderRadius: "2px" }}>
            <div className="w-full h-full bg-biolum/5 blur-xl" />
          </div>

          <div className="absolute top-full mt-3 left-1/2 -translate-x-1/2 opacity-0 group-hover:opacity-100 transition-opacity duration-200 pointer-events-none">
            <div className="px-3 py-1.5 pixel-panel" style={{ borderRadius: "2px" }}>
              <p className="text-[10px] text-text-secondary whitespace-nowrap">
                {room.description}
              </p>
            </div>
          </div>
        </div>

        {room.occupantCount > 0 && (
          <div
            className="absolute -top-1 -right-1 w-3 h-3 bg-lobster pixel-blink"
            style={{ borderRadius: "1px" }}
          />
        )}
      </motion.button>
    </motion.div>
  );
}
