"use client";

import { useState, useEffect, useRef, useCallback } from "react";
import { motion, AnimatePresence } from "framer-motion";
import type { LobbyEntity } from "@/lib/lobby-types";
import { useLanguage } from "@/contexts/LanguageContext";

interface Friend {
  friendId: string;
  userId: string;
  username: string;
  nickname: string;
  avatarEmoji: string;
  since: string;
}

interface FriendRequest {
  id: string;
  fromUserId: string;
  fromUsername: string;
  fromNickname: string;
  fromAvatarEmoji: string;
  createdAt: string;
}

type Tab = "friends" | "requests" | "add";

interface FriendsPanelProps {
  isOpen: boolean;
  onClose: () => void;
  currentUserId: string;
  onStartChat: (entity: LobbyEntity) => void;
  entities: Map<string, LobbyEntity>;
}

export function FriendsPanel({
  isOpen,
  onClose,
  currentUserId,
  onStartChat,
  entities,
}: FriendsPanelProps) {
  const { t } = useLanguage();
  const [activeTab, setActiveTab] = useState<Tab>("friends");
  const [friends, setFriends] = useState<Friend[]>([]);
  const [requests, setRequests] = useState<FriendRequest[]>([]);
  const [searchUsername, setSearchUsername] = useState("");
  const [searchStatus, setSearchStatus] = useState<"idle" | "sending" | "sent" | "error">("idle");
  const [searchError, setSearchError] = useState("");
  const [removingId, setRemovingId] = useState<string | null>(null);
  const searchInputRef = useRef<HTMLInputElement>(null);

  const fetchFriends = useCallback(async () => {
    try {
      const res = await fetch("/api/friends/list");
      if (res.ok) {
        const data = await res.json();
        setFriends(data.friends ?? []);
      }
    } catch {}
  }, []);

  const fetchRequests = useCallback(async () => {
    try {
      const res = await fetch("/api/friends/pending");
      if (res.ok) {
        const data = await res.json();
        setRequests(data.requests ?? []);
      }
    } catch {}
  }, []);

  useEffect(() => {
    if (isOpen) {
      fetchFriends();
      fetchRequests();
    }
  }, [isOpen, fetchFriends, fetchRequests]);

  useEffect(() => {
    if (isOpen && activeTab === "add") {
      const timer = setTimeout(() => searchInputRef.current?.focus(), 300);
      return () => clearTimeout(timer);
    }
  }, [isOpen, activeTab]);

  const handleAccept = async (requestId: string) => {
    try {
      await fetch("/api/friends/accept", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ requestId }),
      });
      await Promise.all([fetchFriends(), fetchRequests()]);
    } catch {}
  };

  const handleReject = async (requestId: string) => {
    try {
      await fetch("/api/friends/reject", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ requestId }),
      });
      await fetchRequests();
    } catch {}
  };

  const handleRemove = async (friendUserId: string) => {
    setRemovingId(friendUserId);
    try {
      await fetch("/api/friends/remove", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ friendUserId }),
      });
      await fetchFriends();
    } catch {} finally {
      setRemovingId(null);
    }
  };

  const handleSendRequest = async () => {
    const trimmed = searchUsername.trim();
    if (!trimmed) return;
    setSearchStatus("sending");
    setSearchError("");
    try {
      const res = await fetch("/api/friends/request", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ toUsername: trimmed }),
      });
      if (res.ok) {
        setSearchStatus("sent");
        setSearchUsername("");
        setTimeout(() => setSearchStatus("idle"), 2000);
      } else {
        const data = await res.json().catch(() => ({}));
        setSearchError(data.error ?? t("friends.error.send_failed"));
        setSearchStatus("error");
        setTimeout(() => setSearchStatus("idle"), 2500);
      }
    } catch {
      setSearchError(t("friends.error.network"));
      setSearchStatus("error");
      setTimeout(() => setSearchStatus("idle"), 2500);
    }
  };

  const isOnline = (userId: string): boolean => {
    for (const [, entity] of entities) {
      if (entity.type === "visitor" && entity.id === userId && entity.isOnline) return true;
    }
    return false;
  };

  const friendToEntity = (friend: Friend): LobbyEntity => ({
    id: friend.userId,
    name: friend.nickname,
    type: "visitor",
    avatarEmoji: friend.avatarEmoji,
    x: 0,
    y: 0,
    direction: "right",
    state: "idle",
    isOnline: isOnline(friend.userId),
  });

  const tabs: { key: Tab; label: string; icon: string; count?: number }[] = [
    { key: "friends", label: t("friends.tab.friends"), icon: "👥", count: friends.length },
    { key: "requests", label: t("friends.tab.requests"), icon: "📬", count: requests.length },
    { key: "add", label: t("friends.tab.add"), icon: "➕" },
  ];

  if (!isOpen) return null;

  return (
    <>
      <motion.div
        key="friends-backdrop"
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        transition={{ duration: 0.2 }}
        className="fixed inset-0 z-40"
        style={{ background: "rgba(2, 6, 14, 0.55)" }}
        onClick={onClose}
      />

      <motion.div
        key="friends-panel"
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
          <span className="text-xl">🦞</span>
          <h2 className="flex-1 font-bold text-pixel-gold text-sm pixel-font text-shadow-pixel">
            {t("friends.title")}
          </h2>
          <button
            onClick={onClose}
            className="w-8 h-8 flex items-center justify-center text-text-muted hover:text-pixel-gold transition-all cursor-pointer pixel-font text-shadow-pixel pixel-border"
            style={{ background: "rgba(10,22,40,0.8)", borderRadius: "2px" }}
          >
            ✕
          </button>
        </div>

        <div
          className="flex px-2 pt-2 pb-0 gap-1"
          style={{
            borderBottom: "2px solid var(--ocean-light)",
          }}
        >
          {tabs.map((tab) => (
            <button
              key={tab.key}
              onClick={() => setActiveTab(tab.key)}
              className={`
                flex-1 flex items-center justify-center gap-1.5 px-2 py-2 text-[11px] pixel-font cursor-pointer transition-all relative
                ${
                  activeTab === tab.key
                    ? "text-pixel-gold text-shadow-pixel"
                    : "text-text-muted hover:text-text-secondary"
                }
              `}
              style={{
                background: activeTab === tab.key ? "rgba(15, 35, 64, 0.6)" : "transparent",
                borderRadius: "2px 2px 0 0",
                borderBottom: activeTab === tab.key ? "2px solid var(--pixel-gold)" : "2px solid transparent",
                marginBottom: "-2px",
              }}
            >
              <span className="text-sm">{tab.icon}</span>
              <span>{tab.label}</span>
              {tab.count != null && tab.count > 0 && (
                <span
                  className="px-1.5 py-px text-[9px] font-bold pixel-font leading-none"
                  style={{
                    background: tab.key === "requests" ? "rgba(255, 107, 107, 0.25)" : "rgba(0, 168, 154, 0.2)",
                    color: tab.key === "requests" ? "#ff6b6b" : "var(--biolum)",
                    borderRadius: "2px",
                    border: `1px solid ${tab.key === "requests" ? "rgba(255,107,107,0.3)" : "rgba(0,168,154,0.3)"}`,
                  }}
                >
                  {tab.count}
                </span>
              )}
            </button>
          ))}
        </div>

        <div className="flex-1 overflow-y-auto lobby-scrollbar">
          <AnimatePresence mode="wait">
            {activeTab === "friends" && (
              <motion.div
                key="tab-friends"
                initial={{ opacity: 0, x: -12 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: 12 }}
                transition={{ duration: 0.15 }}
                className="p-3 space-y-1.5"
              >
                {friends.length === 0 ? (
                  <div className="flex flex-col items-center justify-center py-16 text-text-muted/50">
                    <span className="text-4xl mb-3">🫧</span>
                    <p className="text-xs pixel-font text-shadow-pixel text-pixel-gold/40">
                      {t("friends.empty")}
                    </p>
                  </div>
                ) : (
                  friends.map((friend) => {
                    const online = isOnline(friend.userId);
                    return (
                      <motion.div
                        key={friend.friendId}
                        initial={{ opacity: 0, y: 6 }}
                        animate={{ opacity: 1, y: 0 }}
                        className="group flex items-center gap-2.5 px-3 py-2.5 cursor-pointer transition-all pixel-border"
                        style={{
                          background: "rgba(15, 35, 64, 0.3)",
                          borderRadius: "2px",
                        }}
                        onClick={() => onStartChat(friendToEntity(friend))}
                        onMouseEnter={(e) => {
                          (e.currentTarget as HTMLElement).style.background = "rgba(15, 35, 64, 0.6)";
                        }}
                        onMouseLeave={(e) => {
                          (e.currentTarget as HTMLElement).style.background = "rgba(15, 35, 64, 0.3)";
                        }}
                      >
                        <div className="relative">
                          <span className="text-2xl">{friend.avatarEmoji}</span>
                          <span
                            className="absolute -bottom-0.5 -right-0.5 w-2.5 h-2.5 border border-ocean-deep"
                            style={{
                              background: online ? "var(--pixel-green)" : "var(--text-muted)",
                              borderRadius: "1px",
                              boxShadow: online ? "0 0 4px var(--pixel-green)" : "none",
                            }}
                          />
                        </div>
                        <div className="flex-1 min-w-0">
                          <p className="text-xs font-bold text-pixel-gold pixel-font text-shadow-pixel truncate">
                            {friend.nickname}
                          </p>
                          <p className="text-[10px] text-text-muted pixel-font truncate">
                            @{friend.username}
                          </p>
                        </div>
                        <span className="text-[9px] text-text-muted/40 pixel-font">
                          {online ? t("friends.online") : t("friends.offline")}
                        </span>
                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            handleRemove(friend.userId);
                          }}
                          disabled={removingId === friend.userId}
                          className="opacity-0 group-hover:opacity-100 w-6 h-6 flex items-center justify-center text-text-muted hover:text-lobster transition-all cursor-pointer text-xs"
                          style={{
                            background: "rgba(10,22,40,0.6)",
                            borderRadius: "2px",
                          }}
                        >
                          ✕
                        </button>
                      </motion.div>
                    );
                  })
                )}
              </motion.div>
            )}

            {activeTab === "requests" && (
              <motion.div
                key="tab-requests"
                initial={{ opacity: 0, x: -12 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: 12 }}
                transition={{ duration: 0.15 }}
                className="p-3 space-y-1.5"
              >
                {requests.length === 0 ? (
                  <div className="flex flex-col items-center justify-center py-16 text-text-muted/50">
                    <span className="text-4xl mb-3">📭</span>
                    <p className="text-xs pixel-font text-shadow-pixel text-pixel-gold/40">
                      {t("friends.no_requests")}
                    </p>
                  </div>
                ) : (
                  requests.map((req) => (
                    <motion.div
                      key={req.id}
                      initial={{ opacity: 0, y: 6 }}
                      animate={{ opacity: 1, y: 0 }}
                      className="flex items-center gap-2.5 px-3 py-2.5 pixel-border"
                      style={{
                        background: "rgba(15, 35, 64, 0.3)",
                        borderRadius: "2px",
                      }}
                    >
                      <span className="text-2xl">{req.fromAvatarEmoji}</span>
                      <div className="flex-1 min-w-0">
                        <p className="text-xs font-bold text-pixel-gold pixel-font text-shadow-pixel truncate">
                          {req.fromNickname}
                        </p>
                        <p className="text-[10px] text-text-muted pixel-font truncate">
                          @{req.fromUsername}
                        </p>
                      </div>
                      <div className="flex gap-1">
                        <button
                          onClick={() => handleAccept(req.id)}
                          className="w-7 h-7 flex items-center justify-center text-pixel-green hover:bg-pixel-green/15 transition-all cursor-pointer pixel-border text-sm font-bold"
                          style={{
                            background: "rgba(10,22,40,0.8)",
                            borderRadius: "2px",
                          }}
                        >
                          ✓
                        </button>
                        <button
                          onClick={() => handleReject(req.id)}
                          className="w-7 h-7 flex items-center justify-center text-lobster hover:bg-lobster/15 transition-all cursor-pointer pixel-border text-sm font-bold"
                          style={{
                            background: "rgba(10,22,40,0.8)",
                            borderRadius: "2px",
                          }}
                        >
                          ✗
                        </button>
                      </div>
                    </motion.div>
                  ))
                )}
              </motion.div>
            )}

            {activeTab === "add" && (
              <motion.div
                key="tab-add"
                initial={{ opacity: 0, x: -12 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: 12 }}
                transition={{ duration: 0.15 }}
                className="p-4"
              >
                <p className="text-[11px] text-text-muted pixel-font mb-3">
                  {t("friends.add.hint")}
                </p>
                <div className="flex gap-2">
                  <input
                    ref={searchInputRef}
                    type="text"
                    value={searchUsername}
                    onChange={(e) => setSearchUsername(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter" && !e.nativeEvent.isComposing) handleSendRequest();
                    }}
                    placeholder={t("friends.add.placeholder")}
                    className="flex-1 px-3 py-2 text-sm text-text-primary placeholder:text-text-muted/50 focus:outline-none transition-all pixel-border"
                    style={{
                      background: "rgba(15, 35, 64, 0.5)",
                      borderRadius: "2px",
                    }}
                  />
                  <button
                    onClick={handleSendRequest}
                    disabled={!searchUsername.trim() || searchStatus === "sending"}
                    className="px-3 py-2 text-pixel-gold text-xs font-bold pixel-font text-shadow-pixel disabled:opacity-30 disabled:cursor-not-allowed transition-all cursor-pointer pixel-border-gold"
                    style={{
                      background: "rgba(10, 22, 40, 0.9)",
                      borderRadius: "2px",
                    }}
                  >
                    {searchStatus === "sending"
                      ? t("friends.add.sending")
                      : searchStatus === "sent"
                        ? t("friends.add.sent")
                        : t("friends.add.send")}
                  </button>
                </div>

                <AnimatePresence>
                  {searchStatus === "sent" && (
                    <motion.p
                      initial={{ opacity: 0, y: -4 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0 }}
                      className="mt-3 text-[11px] text-pixel-green pixel-font text-shadow-pixel"
                    >
                      {t("friends.add.success")}
                    </motion.p>
                  )}
                  {searchStatus === "error" && (
                    <motion.p
                      initial={{ opacity: 0, y: -4 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0 }}
                      className="mt-3 text-[11px] text-lobster pixel-font"
                    >
                      ✗ {searchError}
                    </motion.p>
                  )}
                </AnimatePresence>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </motion.div>
    </>
  );
}

export function usePendingCount(): number {
  const [count, setCount] = useState(0);
  useEffect(() => {
    let mounted = true;
    const load = async () => {
      try {
        const res = await fetch("/api/friends/pending");
        if (res.ok && mounted) {
          const data = await res.json();
          setCount(data.requests?.length ?? 0);
        }
      } catch {}
    };
    load();
    const iv = setInterval(load, 30000);
    return () => {
      mounted = false;
      clearInterval(iv);
    };
  }, []);
  return count;
}
