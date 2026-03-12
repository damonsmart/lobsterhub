"use client";

import type { LobbyEntity } from "@/lib/lobby-types";
import { useLanguage } from "@/contexts/LanguageContext";

interface ProfileCardProps {
  entity: LobbyEntity;
  className?: string;
  compact?: boolean;
}

export function ProfileCard({ entity, className = "", compact = false }: ProfileCardProps) {
  const { t, tMsg } = useLanguage();
  const typeBadge: Record<
    LobbyEntity["type"],
    { label: string; emoji: string; colorClass: string }
  > = {
    lobster: {
      label: t("profile.type.lobster"),
      emoji: "🦞",
      colorClass: "text-pixel-gold bg-pixel-gold/15 border-pixel-gold/30",
    },
    npc: {
      label: t("profile.type.npc"),
      emoji: "🤖",
      colorClass: "text-biolum bg-biolum/15 border-biolum/30",
    },
    visitor: {
      label: t("profile.type.visitor"),
      emoji: "👤",
      colorClass: "text-text-secondary bg-text-secondary/10 border-text-secondary/20",
    },
  };

  const formatOnlineTime = (minutes: number): string => {
    if (minutes < 60) return t("profile.time.minutes", { minutes });
    if (minutes < 1440) return t("profile.time.hours", { hours: Math.floor(minutes / 60) });
    return t("profile.time.days", { days: Math.floor(minutes / 1440) });
  };

  const badge = typeBadge[entity.type];
  const panelClass = entity.type === "lobster" ? "pixel-panel-gold" : "pixel-panel";
  const displayName = t(`entity.${entity.id}.name`, {}, entity.name);
  const descText = entity.bio
    ? t(`entity.${entity.id}.bio`, {}, entity.bio)
    : entity.persona
      ? t(`entity.${entity.id}.persona`, {}, entity.persona)
      : "";

  return (
    <div
      className={`
        ${panelClass}
        ${compact ? "max-w-[200px] px-2.5 py-2" : "max-w-[260px] px-3.5 py-3"}
        pointer-events-auto select-none
        ${className}
      `}
      style={{
        borderRadius: "2px",
        background: "rgba(8, 18, 36, 0.97)",
        backdropFilter: "blur(8px)",
      }}
    >
      <div className="flex items-center gap-2">
        <span className={compact ? "text-2xl" : "text-3xl"} style={{ lineHeight: 1 }}>
          {entity.avatarEmoji}
        </span>
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-1.5">
            <span
              className={`
                pixel-font text-shadow-pixel text-pixel-gold font-bold truncate
                ${compact ? "text-[12px]" : "text-[14px]"}
              `}
            >
              {displayName}
            </span>
            {entity.level != null && entity.level > 0 && (
              <span
                className={`
                  pixel-font text-pixel-green font-bold shrink-0
                  ${compact ? "text-[9px]" : "text-[10px]"}
                `}
              >
                Lv.{entity.level}
              </span>
            )}
          </div>
          <span
            className={`
              inline-flex items-center gap-0.5 pixel-font font-bold border
              ${badge.colorClass}
              ${compact ? "text-[8px] px-1 py-px mt-0.5" : "text-[9px] px-1.5 py-0.5 mt-1"}
            `}
            style={{ borderRadius: "1px" }}
          >
            {badge.emoji} {badge.label}
          </span>
        </div>
      </div>

      <div
        className="my-1.5 border-t border-ocean-light/15"
        style={{ borderStyle: "dashed" }}
      />

      <div className={`space-y-0.5 ${compact ? "text-[10px]" : "text-[11px]"}`}>
        {entity.location && (
          <p className="pixel-font text-pixel-gold/80 truncate">
            📍 {tMsg(entity.location)}
          </p>
        )}
        {descText && (
          <p className="pixel-font text-text-secondary line-clamp-2 whitespace-normal leading-relaxed">
            {descText}
          </p>
        )}
      </div>

      {!compact && (entity.onlineMinutes != null || entity.interactions != null) && (
        <>
          <div
            className="my-1.5 border-t border-ocean-light/15"
            style={{ borderStyle: "dashed" }}
          />
          <div className="flex items-center gap-2 text-[10px] pixel-font text-text-muted">
            {entity.onlineMinutes != null && (
              <span>{t("profile.online_time", { time: formatOnlineTime(entity.onlineMinutes) })}</span>
            )}
            {entity.onlineMinutes != null && entity.interactions != null && (
              <span className="text-ocean-light/30">·</span>
            )}
            {entity.interactions != null && (
              <span>{t("profile.interactions", { count: entity.interactions })}</span>
            )}
          </div>
        </>
      )}
    </div>
  );
}
