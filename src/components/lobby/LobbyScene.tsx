"use client";

import { useMemo } from "react";
import { motion } from "framer-motion";
import type { LobbyEntity, Room } from "@/lib/lobby-types";
import { useLanguage } from "@/contexts/LanguageContext";
import { LobsterAvatar } from "./LobsterAvatar";
import { RoomPortal } from "./RoomPortal";
import { LobbyInfo } from "./LobbyInfo";

interface LobbySceneProps {
  entities: Map<string, LobbyEntity>;
  rooms: Room[];
  connected: boolean;
  visitorId: string;
  onEntitySelect: (entity: LobbyEntity) => void;
  onRoomEnter: (room: Room) => void;
}

const BUBBLE_COUNT = 22;

const SEABED_ITEMS = [
  { emoji: "🪸", x: 5, y: 88, size: "text-3xl", delay: 0, sway: 3.5 },
  { emoji: "🌿", x: 15, y: 91, size: "text-2xl", delay: 0.5, sway: 4.2 },
  { emoji: "🪨", x: 28, y: 93, size: "text-lg", delay: 0, sway: 0 },
  { emoji: "🐚", x: 42, y: 90, size: "text-base", delay: 1.2, sway: 0 },
  { emoji: "🪸", x: 55, y: 92, size: "text-2xl", delay: 0.3, sway: 5 },
  { emoji: "🌿", x: 68, y: 89, size: "text-3xl", delay: 0.8, sway: 3.8 },
  { emoji: "🪨", x: 82, y: 91, size: "text-lg", delay: 1.5, sway: 0 },
  { emoji: "🌿", x: 92, y: 90, size: "text-2xl", delay: 0.6, sway: 4.5 },
  { emoji: "🪸", x: 35, y: 96, size: "text-xl", delay: 0.9, sway: 4 },
  { emoji: "🐚", x: 75, y: 95, size: "text-sm", delay: 0.4, sway: 0 },
  { emoji: "🌿", x: 48, y: 94, size: "text-xl", delay: 1.0, sway: 3.2 },
];

const AMBIENT_FISH = [
  { emoji: "🐟", y: 15, duration: 22, delay: 0, size: "text-lg", opacity: 0.35, direction: "right" as const },
  { emoji: "🐠", y: 35, duration: 18, delay: 5, size: "text-base", opacity: 0.3, direction: "left" as const },
  { emoji: "🐡", y: 55, duration: 28, delay: 10, size: "text-sm", opacity: 0.25, direction: "right" as const },
  { emoji: "🐟", y: 70, duration: 25, delay: 15, size: "text-xs", opacity: 0.2, direction: "left" as const },
  { emoji: "🦑", y: 25, duration: 32, delay: 8, size: "text-sm", opacity: 0.2, direction: "right" as const },
];

const LIGHT_RAYS = [
  { left: "10%", width: 100, delay: 0 },
  { left: "35%", width: 80, delay: 2 },
  { left: "60%", width: 130, delay: 4 },
  { left: "82%", width: 90, delay: 6 },
];

const PLANKTON_COUNT = 15;

export function LobbyScene({
  entities,
  rooms,
  connected,
  visitorId,
  onEntitySelect,
  onRoomEnter,
}: LobbySceneProps) {
  const { t, tMsg } = useLanguage();
  const lobbyEntities = useMemo(
    () => Array.from(entities.values()).filter((e) => !e.roomId),
    [entities]
  );

  const translatedRooms = useMemo(
    () =>
      rooms.map((room) => ({
        ...room,
        name: t(`room.${room.id}.name`, {}, room.name),
        description: t(`room.${room.id}.description`, {}, room.description),
      })),
    [rooms, t]
  );

  const translatedLobbyEntities = useMemo(
    () =>
      lobbyEntities.map((entity) => ({
        ...entity,
        name: t(`entity.${entity.id}.name`, {}, entity.name),
        persona: entity.persona
          ? t(`entity.${entity.id}.persona`, {}, entity.persona)
          : entity.persona,
        bio: entity.bio ? t(`entity.${entity.id}.bio`, {}, entity.bio) : entity.bio,
        bubble: entity.bubble
          ? { ...entity.bubble, text: tMsg(entity.bubble?.text ?? "") }
          : entity.bubble,
      })),
    [lobbyEntities, t, tMsg]
  );

  const onlineCount = useMemo(
    () => Array.from(entities.values()).filter((e) => e.isOnline).length,
    [entities]
  );

  const bubblePositions = useMemo(
    () =>
      Array.from({ length: BUBBLE_COUNT }, (_, i) => ({
        left: `${3 + ((i * 13) % 94)}%`,
        delay: `${(i * 1.1) % 8}s`,
        duration: `${5 + (i % 5) * 1.2}s`,
        size: i % 4 === 0 ? 6 : i % 4 === 1 ? 4 : i % 4 === 2 ? 3 : 5,
      })),
    []
  );

  const planktonPositions = useMemo(
    () =>
      Array.from({ length: PLANKTON_COUNT }, (_, i) => ({
        left: `${5 + ((i * 19) % 90)}%`,
        top: `${10 + ((i * 23) % 70)}%`,
        delay: `${(i * 1.7) % 10}s`,
        duration: `${6 + (i % 4) * 2}s`,
        size: i % 3 === 0 ? 3 : 2,
      })),
    []
  );

  return (
    <div className="lobby-scene relative w-full h-full overflow-hidden select-none">
      {/* Layer 1: Deep gradient background */}
      <div className="absolute inset-0 bg-gradient-to-b from-ocean-surface/20 via-ocean-mid/40 via-60% to-ocean-deep" />

      {/* Layer 2: Light rays from top */}
      <div className="absolute inset-0 pointer-events-none overflow-hidden">
        {LIGHT_RAYS.map((ray, i) => (
          <div
            key={`ray-${i}`}
            className="lobby-light-ray"
            style={{
              left: ray.left,
              width: `${ray.width}px`,
              animationDelay: `${ray.delay}s`,
              animationDuration: `${8 + i * 2}s`,
            }}
          />
        ))}
      </div>

      {/* Layer 3: Far background ambient fish */}
      <div className="absolute inset-0 pointer-events-none overflow-hidden">
        {AMBIENT_FISH.map((fish, i) => (
          <div
            key={`fish-${i}`}
            className={`lobby-ambient-fish ${fish.direction === "right" ? "swim-right" : "swim-left"}`}
            style={{
              top: `${fish.y}%`,
              fontSize: undefined,
              animationDuration: `${fish.duration}s`,
              animationDelay: `${fish.delay}s`,
              opacity: fish.opacity,
            }}
          >
            <span className={fish.size}>{fish.emoji}</span>
          </div>
        ))}
      </div>

      {/* Layer 4: Caustics */}
      <div className="absolute inset-0 lobby-caustics opacity-[0.04]" />

      {/* Layer 5: Mid-ground plankton particles */}
      <div className="absolute inset-0 pointer-events-none">
        {planktonPositions.map((p, i) => (
          <div
            key={`plankton-${i}`}
            className="lobby-plankton"
            style={{
              left: p.left,
              top: p.top,
              animationDelay: p.delay,
              animationDuration: p.duration,
              width: `${p.size}px`,
              height: `${p.size}px`,
            }}
          />
        ))}
      </div>

      {/* Layer 6: Bubble particles (enhanced with horizontal drift) */}
      <div className="absolute inset-0 pointer-events-none">
        {bubblePositions.map((b, i) => (
          <div
            key={`bubble-${i}`}
            className="lobby-bubble-particle absolute"
            style={{
              left: b.left,
              animationDelay: b.delay,
              animationDuration: b.duration,
              width: `${b.size}px`,
              height: `${b.size}px`,
            }}
          />
        ))}
      </div>

      {/* Layer 7: Seabed with animated seaweed */}
      <div className="absolute inset-x-0 bottom-0 h-[18%] pointer-events-none">
        <div className="absolute inset-0 bg-gradient-to-t from-ocean-deep via-ocean-deep/80 to-transparent" />
        {SEABED_ITEMS.map((item, i) => (
          <motion.span
            key={`seabed-${i}`}
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 0.7, y: 0 }}
            transition={{ delay: 0.5 + item.delay, duration: 0.6 }}
            className={`absolute ${item.size} pointer-events-none ${item.sway > 0 ? "lobby-seaweed" : ""}`}
            style={{
              left: `${item.x}%`,
              bottom: `${100 - item.y}%`,
              animationDuration: item.sway > 0 ? `${item.sway}s` : undefined,
              animationDelay: item.sway > 0 ? `${item.delay}s` : undefined,
            }}
          >
            {item.emoji}
          </motion.span>
        ))}
      </div>

      {/* HUD */}
        <LobbyInfo
          onlineCount={onlineCount}
          rooms={translatedRooms}
          connected={connected}
          onRoomClick={onRoomEnter}
        />

      {/* Layer 8: Entities and portals */}
      <div className="absolute inset-0">
        {translatedRooms.map((room) => (
          <RoomPortal key={room.id} room={room} onEnter={onRoomEnter} />
        ))}

        {translatedLobbyEntities.map((entity, index) => (
          <LobsterAvatar
            key={entity.id}
            entity={entity}
            isSelf={entity.id === visitorId}
            onSelect={onEntitySelect}
            swimDelay={index * 0.7}
          />
        ))}
      </div>

      {translatedLobbyEntities.length === 0 && (
        <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ delay: 1 }}
            className="text-center"
          >
            <span className="text-5xl block mb-3 swim-entity">🌊</span>
            <p className="text-text-muted text-sm pixel-font text-shadow-pixel">
              {t("lobby.empty")}
            </p>
          </motion.div>
        </div>
      )}
    </div>
  );
}
