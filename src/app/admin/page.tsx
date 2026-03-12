"use client";

import { useState, useEffect, useCallback } from "react";
import { motion, AnimatePresence } from "framer-motion";

interface Stats {
  totalUsers: number;
  totalLobsters: number;
  onlineLobsters: number;
  totalVirtualUsers: number;
  activeVirtualUsers: number;
  todayNewUsers?: number;
  todayActiveUsers?: number;
  registrationTrend?: Array<{ date: string; count: number }>;
  relay?: {
    connections: { lobbyViewers: number; bridges: number; entities: number; wsClients: number };
    memory: { rss: number; heapUsed: number; heapTotal: number };
    uptime: number;
    counts: { npcs: number; virtualUsers: number; rooms: number };
  };
}

interface VirtualUser {
  id: string;
  name: string;
  avatarEmoji: string;
  persona: string;
  city: string;
  country: string;
  bio: string;
  level: number;
  aiProvider: string;
  isActive: boolean;
  autoChat: boolean;
  homeX: number;
  homeY: number;
  walkRadius: number;
  createdAt: string;
  updatedAt: string;
}

interface User {
  id: string;
  username: string;
  nickname: string;
  avatarEmoji: string;
  location: string;
  createdAt: string;
  lastLoginAt: string;
}

interface RelayStats {
  uptime: number;
  memory: { rss: number; heapUsed: number; heapTotal: number };
  connections: { lobbyViewers: number; bridges: number; entities: number; wsClients: number };
  counts: { npcs: number; virtualUsers: number; rooms: number };
}

interface NpcInfo {
  id: string;
  name: string;
  avatarEmoji: string;
  npcType: string;
  speechIntervalMs: number;
  homeX: number;
  homeY: number;
  isOnline: boolean;
  x: number;
  y: number;
}

interface NewsCache {
  cacheSize: number;
  cursor: number;
  headlines: Array<{ text: string; fetchedAt: number }>;
  isRunning: boolean;
  fetchIntervalMs: number;
}

interface GameStats {
  activeGames: number;
  totalGames: number;
  playerWins: number;
  dealerWins: number;
  pushes: number;
  playerWinRate: number;
}

interface NpcAdminData {
  npcs: NpcInfo[];
  newsCache: NewsCache;
  gameStats: GameStats;
}

interface ChatStatsData {
  totalMessages: number;
  todayMessages: number;
  dailyTrend: Array<{ d: string; c: number }>;
  topChatters: Array<{ sender_id: string; c: number }>;
}

interface ChatMessage {
  id: number;
  sender_id: string;
  target_id: string;
  role: string;
  content: string;
  created_at: string;
}

type Tab = "stats" | "virtual-users" | "users" | "npcs" | "chat";

const EMPTY_FORM: Partial<VirtualUser> = {
  name: "",
  avatarEmoji: "🦞",
  persona: "",
  city: "",
  country: "",
  bio: "",
  level: 1,
  aiProvider: "gemini",
  isActive: true,
  autoChat: false,
  homeX: 50,
  homeY: 50,
  walkRadius: 30,
};

const panelStyle: React.CSSProperties = {
  background: "rgba(10, 22, 40, 0.95)",
  borderRadius: "2px",
  boxShadow:
    "-3px 0 0 0 #1a3a5c, 3px 0 0 0 #1a3a5c, 0 -3px 0 0 #1a3a5c, 0 3px 0 0 #1a3a5c, -3px -3px 0 0 #1a3a5c, 3px -3px 0 0 #1a3a5c, -3px 3px 0 0 #1a3a5c, 3px 3px 0 0 #1a3a5c",
};

const goldPanelStyle: React.CSSProperties = {
  background: "rgba(10, 22, 40, 0.95)",
  borderRadius: "2px",
  boxShadow:
    "-3px 0 0 0 #f0c040, 3px 0 0 0 #f0c040, 0 -3px 0 0 #f0c040, 0 3px 0 0 #f0c040, -3px -3px 0 0 #f0c040, 3px -3px 0 0 #f0c040, -3px 3px 0 0 #f0c040, 3px 3px 0 0 #f0c040, -6px 0 0 0 #b8942e, 6px 0 0 0 #b8942e, 0 -6px 0 0 #b8942e, 0 6px 0 0 #b8942e",
};

const inputStyle: React.CSSProperties = {
  background: "rgba(15, 35, 64, 0.6)",
  borderRadius: "2px",
  border: "none",
  color: "#e2ecf4",
  fontFamily: "var(--font-pixel), monospace",
  fontSize: "12px",
  padding: "10px 14px",
  width: "100%",
  outline: "none",
  boxShadow:
    "-2px 0 0 0 #1a3a5c, 2px 0 0 0 #1a3a5c, 0 -2px 0 0 #1a3a5c, 0 2px 0 0 #1a3a5c",
};

const btnGold: React.CSSProperties = {
  background: "rgba(240, 192, 64, 0.12)",
  color: "#f0c040",
  border: "none",
  borderRadius: "2px",
  fontFamily: "var(--font-pixel), monospace",
  fontSize: "11px",
  padding: "8px 18px",
  cursor: "pointer",
  textShadow: "2px 2px 0 #0a0e1a, -1px -1px 0 #0a0e1a",
  boxShadow:
    "-3px 0 0 0 #f0c040, 3px 0 0 0 #f0c040, 0 -3px 0 0 #f0c040, 0 3px 0 0 #f0c040, -3px -3px 0 0 #f0c040, 3px -3px 0 0 #f0c040, -3px 3px 0 0 #f0c040, 3px 3px 0 0 #f0c040",
};

const btnDanger: React.CSSProperties = {
  ...btnGold,
  background: "rgba(232, 93, 74, 0.12)",
  color: "#e85d4a",
  boxShadow:
    "-3px 0 0 0 #e85d4a, 3px 0 0 0 #e85d4a, 0 -3px 0 0 #e85d4a, 0 3px 0 0 #e85d4a, -3px -3px 0 0 #e85d4a, 3px -3px 0 0 #e85d4a, -3px 3px 0 0 #e85d4a, 3px 3px 0 0 #e85d4a",
};

const btnGreen: React.CSSProperties = {
  ...btnGold,
  background: "rgba(64, 216, 112, 0.12)",
  color: "#40d870",
  boxShadow:
    "-3px 0 0 0 #40d870, 3px 0 0 0 #40d870, 0 -3px 0 0 #40d870, 0 3px 0 0 #40d870, -3px -3px 0 0 #40d870, 3px -3px 0 0 #40d870, -3px 3px 0 0 #40d870, 3px 3px 0 0 #40d870",
};

const thStyle: React.CSSProperties = {
  padding: "10px 14px",
  textAlign: "left",
  fontFamily: "var(--font-pixel), monospace",
  fontSize: "10px",
  color: "#f0c040",
  textTransform: "uppercase",
  letterSpacing: "1px",
  borderBottom: "3px solid #1a3a5c",
  whiteSpace: "nowrap",
  textShadow: "2px 2px 0 #0a0e1a",
};

const tdStyle: React.CSSProperties = {
  padding: "10px 14px",
  fontFamily: "var(--font-pixel), monospace",
  fontSize: "11px",
  color: "#e2ecf4",
  borderBottom: "2px solid rgba(26, 58, 92, 0.4)",
  whiteSpace: "nowrap",
};

/* ── Helpers ─────────────────────────────────────────── */

const formatUptime = (seconds: number): string => {
  const h = Math.floor(seconds / 3600);
  const m = Math.floor((seconds % 3600) / 60);
  return `${h}h ${m}m`;
};

const timeAgo = (ts: number): string => {
  const diff = Date.now() - ts;
  if (diff < 60000) return `${Math.floor(diff / 1000)}s ago`;
  if (diff < 3600000) return `${Math.floor(diff / 60000)}m ago`;
  if (diff < 86400000) return `${Math.floor(diff / 3600000)}h ago`;
  return `${Math.floor(diff / 86400000)}d ago`;
};

const npcTypeColors: Record<string, string> = {
  news_broadcaster: "#f0c040",
  game_master: "#e85d4a",
  fortune_teller: "#9b59b6",
  entertainer: "#00e5cc",
  scientist: "#40d870",
};

const formatChatTime = (ts: string): string => {
  const d = new Date(ts);
  const mm = String(d.getMonth() + 1).padStart(2, "0");
  const dd = String(d.getDate()).padStart(2, "0");
  const hh = String(d.getHours()).padStart(2, "0");
  const min = String(d.getMinutes()).padStart(2, "0");
  return `${mm}-${dd} ${hh}:${min}`;
};

const truncateId = (id: string): string => (id.length > 8 ? id.slice(0, 8) : id);

/* ── Component ───────────────────────────────────────── */

export default function AdminPage() {
  /* ── Auth state ── */
  const [isLoggedIn, setIsLoggedIn] = useState(false);
  const [password, setPassword] = useState("");
  const [loginError, setLoginError] = useState("");
  const [loginLoading, setLoginLoading] = useState(false);
  const [checkingAuth, setCheckingAuth] = useState(true);

  /* ── Shared state ── */
  const [activeTab, setActiveTab] = useState<Tab>("stats");
  const [stats, setStats] = useState<Stats | null>(null);
  const [virtualUsers, setVirtualUsers] = useState<VirtualUser[]>([]);
  const [users, setUsers] = useState<User[]>([]);
  const [editingUser, setEditingUser] = useState<Partial<VirtualUser> | null>(null);
  const [isCreating, setIsCreating] = useState(false);
  const [formData, setFormData] = useState<Partial<VirtualUser>>(EMPTY_FORM);
  const [saving, setSaving] = useState(false);
  const [deleteConfirm, setDeleteConfirm] = useState<string | null>(null);

  /* ── Enhanced stats state ── */
  const [relayStats, setRelayStats] = useState<RelayStats | null>(null);
  const [chatTrendStats, setChatTrendStats] = useState<ChatStatsData | null>(null);

  /* ── NPC state ── */
  const [npcData, setNpcData] = useState<NpcAdminData | null>(null);
  const [newsRefreshing, setNewsRefreshing] = useState(false);

  /* ── Chat state ── */
  const [chatStats, setChatStats] = useState<ChatStatsData | null>(null);
  const [chatMessages, setChatMessages] = useState<ChatMessage[]>([]);
  const [chatTotal, setChatTotal] = useState(0);
  const [chatPage, setChatPage] = useState(0);
  const [chatSearch, setChatSearch] = useState("");
  const [chatSearchDebounced, setChatSearchDebounced] = useState("");
  const [expandedMsg, setExpandedMsg] = useState<number | null>(null);

  /* ── Fetch: existing ── */
  const fetchStats = useCallback(async () => {
    try {
      const res = await fetch("/api/admin/stats");
      if (res.ok) {
        const data = await res.json();
        setStats(data);
      }
    } catch { /* ignore */ }
  }, []);

  const fetchVirtualUsers = useCallback(async () => {
    try {
      const res = await fetch("/api/admin/virtual-users");
      if (res.ok) {
        const data = await res.json();
        setVirtualUsers(data.virtualUsers || []);
      }
    } catch { /* ignore */ }
  }, []);

  const fetchUsers = useCallback(async () => {
    try {
      const res = await fetch("/api/admin/users");
      if (res.ok) {
        const data = await res.json();
        setUsers(data.users || []);
      }
    } catch { /* ignore */ }
  }, []);

  /* ── Fetch: new ── */
  const fetchRelayStats = useCallback(async () => {
    try {
      const res = await fetch("/api/admin/relay-stats");
      if (res.ok) {
        const data = await res.json();
        setRelayStats(data);
      }
    } catch { /* ignore */ }
  }, []);

  const fetchChatTrendStats = useCallback(async () => {
    try {
      const res = await fetch("/api/admin/chat-stats");
      if (res.ok) {
        const data = await res.json();
        setChatTrendStats(data);
      }
    } catch { /* ignore */ }
  }, []);

  const fetchNpcs = useCallback(async () => {
    try {
      const res = await fetch("/api/admin/npcs");
      if (res.ok) {
        const data = await res.json();
        setNpcData(data);
      }
    } catch { /* ignore */ }
  }, []);

  const fetchChatStats = useCallback(async () => {
    try {
      const res = await fetch("/api/admin/chat-stats");
      if (res.ok) {
        const data = await res.json();
        setChatStats(data);
      }
    } catch { /* ignore */ }
  }, []);

  const fetchChatMessages = useCallback(async () => {
    try {
      const params = new URLSearchParams({ page: String(chatPage), limit: "30" });
      if (chatSearchDebounced) params.set("search", chatSearchDebounced);
      const res = await fetch(`/api/admin/chat-messages?${params.toString()}`);
      if (res.ok) {
        const data = await res.json();
        setChatMessages(data.messages || []);
        setChatTotal(data.total || 0);
      }
    } catch { /* ignore */ }
  }, [chatPage, chatSearchDebounced]);

  /* ── Handlers: new ── */
  const handleRefreshNews = async () => {
    setNewsRefreshing(true);
    try {
      await fetch("/api/admin/npc-news-refresh", { method: "POST" });
      await fetchNpcs();
    } catch { /* ignore */ }
    setNewsRefreshing(false);
  };

  const handleDeleteChatMessage = async (id: number) => {
    if (!window.confirm("Delete this message?")) return;
    try {
      const res = await fetch(`/api/admin/chat-messages?id=${id}`, { method: "DELETE" });
      if (res.ok) {
        await fetchChatMessages();
        await fetchChatStats();
      }
    } catch { /* ignore */ }
  };

  /* ── Effects ── */
  useEffect(() => {
    (async () => {
      try {
        const res = await fetch("/api/admin/stats");
        if (res.ok) {
          setIsLoggedIn(true);
          const data = await res.json();
          setStats(data);
        }
      } catch { /* ignore */ }
      setCheckingAuth(false);
    })();
  }, []);

  useEffect(() => {
    if (!isLoggedIn) return;
    if (activeTab === "stats") {
      fetchStats();
      fetchRelayStats();
      fetchChatTrendStats();
    }
    if (activeTab === "virtual-users") fetchVirtualUsers();
    if (activeTab === "users") fetchUsers();
    if (activeTab === "npcs") fetchNpcs();
    if (activeTab === "chat") fetchChatStats();
  }, [isLoggedIn, activeTab, fetchStats, fetchVirtualUsers, fetchUsers, fetchRelayStats, fetchChatTrendStats, fetchNpcs, fetchChatStats]);

  /* Auto-refresh stats every 15s */
  useEffect(() => {
    if (!isLoggedIn || activeTab !== "stats") return;
    const interval = setInterval(() => {
      fetchStats();
      fetchRelayStats();
      fetchChatTrendStats();
    }, 15000);
    return () => clearInterval(interval);
  }, [isLoggedIn, activeTab, fetchStats, fetchRelayStats, fetchChatTrendStats]);

  /* Chat messages: fetch on page/search change */
  useEffect(() => {
    if (!isLoggedIn || activeTab !== "chat") return;
    fetchChatMessages();
  }, [isLoggedIn, activeTab, fetchChatMessages]);

  /* Debounce chat search */
  useEffect(() => {
    const timer = setTimeout(() => {
      setChatSearchDebounced(chatSearch);
      setChatPage(0);
    }, 500);
    return () => clearTimeout(timer);
  }, [chatSearch]);

  /* ── Handlers: existing (unchanged) ── */
  const handleLogin = async () => {
    setLoginError("");
    if (!password.trim()) {
      setLoginError("Password required");
      return;
    }
    setLoginLoading(true);
    try {
      const res = await fetch("/api/admin/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ password: password.trim() }),
      });
      if (res.ok) {
        setIsLoggedIn(true);
        setPassword("");
      } else {
        const data = await res.json();
        setLoginError(data.error || "Login failed");
      }
    } catch {
      setLoginError("Network error");
    }
    setLoginLoading(false);
  };

  const handleLogout = async () => {
    document.cookie = "admin_token=; path=/; max-age=0";
    setIsLoggedIn(false);
    setStats(null);
    setVirtualUsers([]);
    setUsers([]);
    setRelayStats(null);
    setChatTrendStats(null);
    setNpcData(null);
    setChatStats(null);
    setChatMessages([]);
    setActiveTab("stats");
  };

  const handleSaveVirtualUser = async () => {
    setSaving(true);
    try {
      if (editingUser?.id) {
        const res = await fetch(`/api/admin/virtual-users/${editingUser.id}`, {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(formData),
        });
        if (res.ok) {
          await fetchVirtualUsers();
          setEditingUser(null);
          setIsCreating(false);
        }
      } else {
        const res = await fetch("/api/admin/virtual-users", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(formData),
        });
        if (res.ok) {
          await fetchVirtualUsers();
          setEditingUser(null);
          setIsCreating(false);
          setFormData(EMPTY_FORM);
        }
      }
    } catch { /* ignore */ }
    setSaving(false);
  };

  const handleDeleteVirtualUser = async (id: string) => {
    try {
      const res = await fetch(`/api/admin/virtual-users/${id}`, { method: "DELETE" });
      if (res.ok) {
        await fetchVirtualUsers();
        setDeleteConfirm(null);
      }
    } catch { /* ignore */ }
  };

  const openEditForm = (vu: VirtualUser) => {
    setEditingUser(vu);
    setFormData({
      name: vu.name,
      avatarEmoji: vu.avatarEmoji,
      persona: vu.persona,
      city: vu.city,
      country: vu.country,
      bio: vu.bio,
      level: vu.level,
      aiProvider: vu.aiProvider,
      isActive: vu.isActive,
      autoChat: vu.autoChat,
      homeX: vu.homeX,
      homeY: vu.homeY,
      walkRadius: vu.walkRadius,
    });
    setIsCreating(true);
  };

  const openCreateForm = () => {
    setEditingUser({});
    setFormData(EMPTY_FORM);
    setIsCreating(true);
  };

  /* ── Loading screen ── */
  if (checkingAuth) {
    return (
      <div
        style={{
          minHeight: "100vh",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          background: "linear-gradient(180deg, #0a1628 0%, #060d1a 100%)",
        }}
      >
        <motion.span
          animate={{ rotate: [0, 10, -10, 0], scale: [1, 1.1, 0.95, 1] }}
          transition={{ duration: 1.5, repeat: Infinity }}
          style={{ fontSize: "60px", display: "block" }}
        >
          🦞
        </motion.span>
      </div>
    );
  }

  /* ── Login screen ── */
  if (!isLoggedIn) {
    return (
      <div
        style={{
          minHeight: "100vh",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          background: "linear-gradient(180deg, #0a1628 0%, #060d1a 100%)",
          position: "relative",
          overflow: "hidden",
        }}
      >
        <div
          style={{
            position: "absolute",
            top: "-10%",
            left: "20%",
            width: "100px",
            height: "130%",
            background: "linear-gradient(180deg, rgba(0,229,204,0.04) 0%, transparent 100%)",
            transform: "skewX(-15deg)",
            pointerEvents: "none",
          }}
        />
        <div
          style={{
            position: "absolute",
            top: "-10%",
            left: "70%",
            width: "80px",
            height: "130%",
            background: "linear-gradient(180deg, rgba(0,229,204,0.03) 0%, transparent 100%)",
            transform: "skewX(-15deg)",
            pointerEvents: "none",
          }}
        />

        <motion.div
          initial={{ opacity: 0, y: 30, scale: 0.95 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          transition={{ type: "spring", stiffness: 160, damping: 18 }}
          style={{ width: "100%", maxWidth: "380px", padding: "0 16px", position: "relative", zIndex: 10 }}
        >
          <div style={{ ...goldPanelStyle, padding: "40px 32px", textAlign: "center" }}>
            <div style={{ fontSize: "56px", marginBottom: "8px" }}>🛡️</div>
            <h1
              style={{
                fontFamily: "var(--font-pixel), monospace",
                fontSize: "18px",
                color: "#f0c040",
                marginBottom: "4px",
                textShadow: "2px 2px 0 #0a0e1a, -1px -1px 0 #0a0e1a",
              }}
            >
              ADMIN CONTROL
            </h1>
            <p
              style={{
                fontFamily: "var(--font-pixel), monospace",
                fontSize: "9px",
                color: "#5a7a9a",
                marginBottom: "28px",
                letterSpacing: "2px",
              }}
            >
              LOBSTER HUB HEADQUARTERS
            </p>

            {loginError && (
              <motion.div
                initial={{ opacity: 0, y: -8 }}
                animate={{ opacity: 1, y: 0 }}
                style={{
                  marginBottom: "16px",
                  padding: "8px 12px",
                  fontFamily: "var(--font-pixel), monospace",
                  fontSize: "11px",
                  color: "#e85d4a",
                  background: "rgba(232, 93, 74, 0.1)",
                  borderRadius: "2px",
                  boxShadow:
                    "-2px 0 0 0 #e85d4a, 2px 0 0 0 #e85d4a, 0 -2px 0 0 #e85d4a, 0 2px 0 0 #e85d4a",
                }}
              >
                ✖ {loginError}
              </motion.div>
            )}

            <input
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter" && !e.nativeEvent.isComposing) handleLogin();
              }}
              placeholder="Enter admin password..."
              autoFocus
              style={{ ...inputStyle, marginBottom: "16px" }}
            />

            <button
              onClick={handleLogin}
              disabled={loginLoading || !password.trim()}
              style={{
                ...btnGold,
                width: "100%",
                padding: "12px",
                fontSize: "12px",
                opacity: loginLoading || !password.trim() ? 0.35 : 1,
                cursor: loginLoading || !password.trim() ? "not-allowed" : "pointer",
              }}
            >
              {loginLoading ? "⏳ AUTHENTICATING..." : "🔑 LOGIN"}
            </button>
          </div>
        </motion.div>
      </div>
    );
  }

  /* ── Tab definitions ── */
  const tabs: { key: Tab; label: string; icon: string }[] = [
    { key: "stats", label: "STATS", icon: "📊" },
    { key: "virtual-users", label: "VIRTUAL USERS", icon: "🤖" },
    { key: "users", label: "USERS", icon: "👥" },
    { key: "npcs", label: "NPC", icon: "🎭" },
    { key: "chat", label: "CHAT", icon: "💬" },
  ];

  /* ── Computed values for stats tab ── */
  const regTrend = stats?.registrationTrend || [];
  const regMax = Math.max(...regTrend.map((d) => d.count), 1);
  const msgTrend = chatTrendStats?.dailyTrend || [];
  const msgMax = Math.max(...msgTrend.map((d) => d.c), 1);

  /* ── Computed values for chat tab ── */
  const chatTotalPages = Math.max(1, Math.ceil(chatTotal / 30));
  const chatWeekAvg = chatStats?.dailyTrend?.length
    ? Math.round(chatStats.dailyTrend.reduce((s, d) => s + d.c, 0) / chatStats.dailyTrend.length)
    : 0;

  const overviewCards = [
    { icon: "🌊", label: "Online Now", value: relayStats?.connections?.lobbyViewers ?? stats?.relay?.connections?.lobbyViewers ?? "—", subtitle: "WebSocket Viewers", color: "#40d870" },
    { icon: "👥", label: "Today Active", value: stats?.todayActiveUsers ?? "—", subtitle: "Logged in today", color: "#00e5cc" },
    { icon: "📝", label: "New Today", value: stats?.todayNewUsers ?? "—", subtitle: "Registered today", color: "#f0c040" },
    { icon: "🦞", label: "Entities", value: relayStats?.connections?.entities ?? stats?.relay?.connections?.entities ?? "—", subtitle: "In lobby", color: "#e85d4a" },
  ];

  /* ── Main render ── */
  return (
    <div
      style={{
        minHeight: "100vh",
        background: "linear-gradient(180deg, #0a1628 0%, #060d1a 100%)",
        padding: "0",
      }}
    >
      {/* ── Header / Nav ── */}
      <div
        style={{
          background: "rgba(10, 22, 40, 0.9)",
          borderBottom: "3px solid #1a3a5c",
          padding: "12px 24px",
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          position: "sticky",
          top: 0,
          zIndex: 50,
          backdropFilter: "blur(12px)",
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: "12px" }}>
          <span style={{ fontSize: "28px" }}>🦞</span>
          <div>
            <h1
              style={{
                fontFamily: "var(--font-pixel), monospace",
                fontSize: "14px",
                color: "#f0c040",
                margin: 0,
                textShadow: "2px 2px 0 #0a0e1a",
              }}
            >
              LOBSTER HUB ADMIN
            </h1>
            <p
              style={{
                fontFamily: "var(--font-pixel), monospace",
                fontSize: "8px",
                color: "#5a7a9a",
                margin: 0,
                letterSpacing: "2px",
              }}
            >
              COMMAND CENTER
            </p>
          </div>
        </div>

        <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
          {tabs.map((t) => (
            <button
              key={t.key}
              onClick={() => setActiveTab(t.key)}
              style={{
                background: activeTab === t.key ? "rgba(240, 192, 64, 0.12)" : "transparent",
                color: activeTab === t.key ? "#f0c040" : "#5a7a9a",
                border: "none",
                borderRadius: "2px",
                fontFamily: "var(--font-pixel), monospace",
                fontSize: "10px",
                padding: "8px 14px",
                cursor: "pointer",
                transition: "all 0.15s",
                boxShadow:
                  activeTab === t.key
                    ? "-2px 0 0 0 #f0c040, 2px 0 0 0 #f0c040, 0 -2px 0 0 #f0c040, 0 2px 0 0 #f0c040"
                    : "none",
                textShadow: activeTab === t.key ? "2px 2px 0 #0a0e1a" : "none",
              }}
            >
              {t.icon} {t.label}
            </button>
          ))}

          <div style={{ width: "1px", height: "24px", background: "#1a3a5c", margin: "0 8px" }} />

          <button
            onClick={handleLogout}
            style={{
              ...btnDanger,
              padding: "8px 14px",
              fontSize: "10px",
            }}
          >
            🚪 LOGOUT
          </button>
        </div>
      </div>

      {/* ── Tab Content ── */}
      <div style={{ maxWidth: "1280px", margin: "0 auto", padding: "24px" }}>
        <AnimatePresence mode="wait">
          {/* ═══════════════════════════════════════════════ */}
          {/* STATS TAB — Enhanced Dashboard                 */}
          {/* ═══════════════════════════════════════════════ */}
          {activeTab === "stats" && (
            <motion.div
              key="stats"
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -12 }}
              transition={{ duration: 0.2 }}
            >
              <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: "20px" }}>
                <h2
                  style={{
                    fontFamily: "var(--font-pixel), monospace",
                    fontSize: "14px",
                    color: "#f0c040",
                    textShadow: "2px 2px 0 #0a0e1a",
                    margin: 0,
                  }}
                >
                  📊 DASHBOARD OVERVIEW
                </h2>
                <button
                  onClick={() => { fetchStats(); fetchRelayStats(); fetchChatTrendStats(); }}
                  style={{ ...btnGold, padding: "6px 12px", fontSize: "10px" }}
                >
                  🔄 REFRESH
                </button>
              </div>

              {/* Section A: Real-time Overview Cards */}
              <div style={{ display: "grid", gridTemplateColumns: "repeat(4, 1fr)", gap: "16px", marginBottom: "20px" }}>
                {overviewCards.map((card, i) => (
                  <motion.div
                    key={card.label}
                    initial={{ opacity: 0, y: 20 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ delay: i * 0.08, type: "spring", stiffness: 200, damping: 20 }}
                    style={{ ...panelStyle, padding: "20px", position: "relative", overflow: "hidden" }}
                  >
                    <div style={{ position: "absolute", top: 0, left: 0, right: 0, height: "3px", background: card.color }} />
                    <div style={{ display: "flex", alignItems: "center", gap: "12px" }}>
                      <div
                        style={{
                          width: "44px",
                          height: "44px",
                          display: "flex",
                          alignItems: "center",
                          justifyContent: "center",
                          fontSize: "24px",
                          background: `${card.color}15`,
                          borderRadius: "2px",
                          boxShadow: `-2px 0 0 0 ${card.color}40, 2px 0 0 0 ${card.color}40, 0 -2px 0 0 ${card.color}40, 0 2px 0 0 ${card.color}40`,
                        }}
                      >
                        {card.icon}
                      </div>
                      <div>
                        <div
                          style={{
                            fontFamily: "var(--font-pixel), monospace",
                            fontSize: "22px",
                            color: card.color,
                            textShadow: "2px 2px 0 #0a0e1a",
                            lineHeight: 1,
                          }}
                        >
                          {card.value}
                        </div>
                        <div
                          style={{
                            fontFamily: "var(--font-pixel), monospace",
                            fontSize: "9px",
                            color: "#5a7a9a",
                            marginTop: "4px",
                            textTransform: "uppercase",
                            letterSpacing: "1px",
                          }}
                        >
                          {card.subtitle}
                        </div>
                      </div>
                    </div>
                  </motion.div>
                ))}
              </div>

              {/* Section B: System Status Bar */}
              <motion.div
                initial={{ opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.32 }}
                style={{ ...panelStyle, padding: "16px 24px", marginBottom: "20px" }}
              >
                <div style={{ display: "flex", alignItems: "center", gap: "32px", flexWrap: "wrap" }}>
                  {/* Relay status */}
                  <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
                    <span
                      style={{
                        fontFamily: "var(--font-pixel), monospace",
                        fontSize: "10px",
                        color: "#5a7a9a",
                        textTransform: "uppercase",
                        letterSpacing: "1px",
                      }}
                    >
                      Relay
                    </span>
                    <span
                      style={{
                        display: "inline-block",
                        width: "8px",
                        height: "8px",
                        borderRadius: "2px",
                        background: relayStats ? "#40d870" : "#e85d4a",
                        boxShadow: relayStats ? "0 0 6px rgba(64, 216, 112, 0.5)" : "0 0 6px rgba(232, 93, 74, 0.5)",
                      }}
                    />
                    <span
                      style={{
                        fontFamily: "var(--font-pixel), monospace",
                        fontSize: "11px",
                        color: relayStats ? "#40d870" : "#e85d4a",
                      }}
                    >
                      {relayStats ? "Online" : "Offline"}
                    </span>
                  </div>

                  <div style={{ width: "1px", height: "20px", background: "#1a3a5c" }} />

                  {/* Uptime */}
                  <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
                    <span style={{ fontFamily: "var(--font-pixel), monospace", fontSize: "10px", color: "#5a7a9a", textTransform: "uppercase", letterSpacing: "1px" }}>
                      Uptime
                    </span>
                    <span style={{ fontFamily: "var(--font-pixel), monospace", fontSize: "11px", color: "#e2ecf4" }}>
                      {relayStats ? formatUptime(relayStats.uptime) : "—"}
                    </span>
                  </div>

                  <div style={{ width: "1px", height: "20px", background: "#1a3a5c" }} />

                  {/* Memory */}
                  <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
                    <span style={{ fontFamily: "var(--font-pixel), monospace", fontSize: "10px", color: "#5a7a9a", textTransform: "uppercase", letterSpacing: "1px" }}>
                      Memory
                    </span>
                    <span style={{ fontFamily: "var(--font-pixel), monospace", fontSize: "11px", color: "#e2ecf4" }}>
                      {relayStats ? `${(relayStats.memory.heapUsed / 1024 / 1024).toFixed(0)} MB` : "—"}
                    </span>
                  </div>

                  <div style={{ width: "1px", height: "20px", background: "#1a3a5c" }} />

                  {/* WS Connections */}
                  <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
                    <span style={{ fontFamily: "var(--font-pixel), monospace", fontSize: "10px", color: "#5a7a9a", textTransform: "uppercase", letterSpacing: "1px" }}>
                      WS Connections
                    </span>
                    <span style={{ fontFamily: "var(--font-pixel), monospace", fontSize: "11px", color: "#00e5cc" }}>
                      {relayStats?.connections?.wsClients ?? "—"}
                    </span>
                  </div>
                </div>
              </motion.div>

              {/* Section C: 7-Day Trends */}
              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "16px", marginBottom: "20px" }}>
                {/* Registration Trend */}
                <motion.div
                  initial={{ opacity: 0, y: 12 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: 0.4 }}
                  style={{ ...panelStyle, padding: "20px" }}
                >
                  <h3
                    style={{
                      fontFamily: "var(--font-pixel), monospace",
                      fontSize: "11px",
                      color: "#f0c040",
                      textShadow: "2px 2px 0 #0a0e1a",
                      margin: "0 0 16px 0",
                    }}
                  >
                    📈 REGISTRATION TREND
                  </h3>
                  <div style={{ display: "flex", alignItems: "flex-end", gap: "4px", height: "80px" }}>
                    {regTrend.length > 0 ? (
                      regTrend.map((item, i) => {
                        const h = (item.count / regMax) * 80;
                        return (
                          <div key={i} style={{ flex: 1, display: "flex", flexDirection: "column", alignItems: "center" }}>
                            <div
                              style={{
                                fontFamily: "var(--font-pixel), monospace",
                                fontSize: "8px",
                                color: "#f0c040",
                                marginBottom: "2px",
                              }}
                            >
                              {item.count > 0 ? item.count : ""}
                            </div>
                            <div
                              style={{
                                width: "100%",
                                maxWidth: "32px",
                                height: `${Math.max(h, 2)}px`,
                                background: "rgba(240, 192, 64, 0.6)",
                                borderRadius: "2px 2px 0 0",
                                transition: "height 0.3s",
                                boxShadow: "-1px 0 0 0 #f0c04060, 1px 0 0 0 #f0c04060",
                              }}
                            />
                          </div>
                        );
                      })
                    ) : (
                      <div style={{ flex: 1, display: "flex", alignItems: "center", justifyContent: "center" }}>
                        <span style={{ fontFamily: "var(--font-pixel), monospace", fontSize: "10px", color: "#5a7a9a" }}>No data</span>
                      </div>
                    )}
                  </div>
                  {regTrend.length > 0 && (
                    <div style={{ display: "flex", gap: "4px", marginTop: "4px" }}>
                      {regTrend.map((item, i) => (
                        <div
                          key={i}
                          style={{
                            flex: 1,
                            textAlign: "center",
                            fontFamily: "var(--font-pixel), monospace",
                            fontSize: "7px",
                            color: "#5a7a9a",
                          }}
                        >
                          {item.date.slice(5)}
                        </div>
                      ))}
                    </div>
                  )}
                </motion.div>

                {/* Message Trend */}
                <motion.div
                  initial={{ opacity: 0, y: 12 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: 0.48 }}
                  style={{ ...panelStyle, padding: "20px" }}
                >
                  <h3
                    style={{
                      fontFamily: "var(--font-pixel), monospace",
                      fontSize: "11px",
                      color: "#00e5cc",
                      textShadow: "2px 2px 0 #0a0e1a",
                      margin: "0 0 16px 0",
                    }}
                  >
                    💬 MESSAGE TREND
                  </h3>
                  <div style={{ display: "flex", alignItems: "flex-end", gap: "4px", height: "80px" }}>
                    {msgTrend.length > 0 ? (
                      msgTrend.map((item, i) => {
                        const h = (item.c / msgMax) * 80;
                        return (
                          <div key={i} style={{ flex: 1, display: "flex", flexDirection: "column", alignItems: "center" }}>
                            <div
                              style={{
                                fontFamily: "var(--font-pixel), monospace",
                                fontSize: "8px",
                                color: "#00e5cc",
                                marginBottom: "2px",
                              }}
                            >
                              {item.c > 0 ? item.c : ""}
                            </div>
                            <div
                              style={{
                                width: "100%",
                                maxWidth: "32px",
                                height: `${Math.max(h, 2)}px`,
                                background: "rgba(0, 229, 204, 0.5)",
                                borderRadius: "2px 2px 0 0",
                                transition: "height 0.3s",
                                boxShadow: "-1px 0 0 0 #00e5cc60, 1px 0 0 0 #00e5cc60",
                              }}
                            />
                          </div>
                        );
                      })
                    ) : (
                      <div style={{ flex: 1, display: "flex", alignItems: "center", justifyContent: "center" }}>
                        <span style={{ fontFamily: "var(--font-pixel), monospace", fontSize: "10px", color: "#5a7a9a" }}>No data</span>
                      </div>
                    )}
                  </div>
                  {msgTrend.length > 0 && (
                    <div style={{ display: "flex", gap: "4px", marginTop: "4px" }}>
                      {msgTrend.map((item, i) => (
                        <div
                          key={i}
                          style={{
                            flex: 1,
                            textAlign: "center",
                            fontFamily: "var(--font-pixel), monospace",
                            fontSize: "7px",
                            color: "#5a7a9a",
                          }}
                        >
                          {item.d.slice(5)}
                        </div>
                      ))}
                    </div>
                  )}
                </motion.div>
              </div>

              {/* Stats summary row */}
              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "16px" }}>
                <div style={{ ...panelStyle, padding: "14px 20px", display: "flex", alignItems: "center", justifyContent: "space-between" }}>
                  <span style={{ fontFamily: "var(--font-pixel), monospace", fontSize: "10px", color: "#5a7a9a", textTransform: "uppercase", letterSpacing: "1px" }}>
                    Total Messages
                  </span>
                  <span style={{ fontFamily: "var(--font-pixel), monospace", fontSize: "16px", color: "#00e5cc", textShadow: "2px 2px 0 #0a0e1a" }}>
                    {chatTrendStats?.totalMessages ?? "—"}
                  </span>
                </div>
                <div style={{ ...panelStyle, padding: "14px 20px", display: "flex", alignItems: "center", justifyContent: "space-between" }}>
                  <span style={{ fontFamily: "var(--font-pixel), monospace", fontSize: "10px", color: "#5a7a9a", textTransform: "uppercase", letterSpacing: "1px" }}>
                    Today Messages
                  </span>
                  <span style={{ fontFamily: "var(--font-pixel), monospace", fontSize: "16px", color: "#f0c040", textShadow: "2px 2px 0 #0a0e1a" }}>
                    {chatTrendStats?.todayMessages ?? "—"}
                  </span>
                </div>
              </div>
            </motion.div>
          )}

          {/* ═══════════════════════════════════════════════ */}
          {/* VIRTUAL USERS TAB — Preserved exactly          */}
          {/* ═══════════════════════════════════════════════ */}
          {activeTab === "virtual-users" && (
            <motion.div
              key="virtual-users"
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -12 }}
              transition={{ duration: 0.2 }}
            >
              <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: "20px" }}>
                <h2
                  style={{
                    fontFamily: "var(--font-pixel), monospace",
                    fontSize: "14px",
                    color: "#f0c040",
                    textShadow: "2px 2px 0 #0a0e1a",
                    margin: 0,
                  }}
                >
                  🤖 VIRTUAL USERS ({virtualUsers.length})
                </h2>
                <div style={{ display: "flex", gap: "8px" }}>
                  <button onClick={fetchVirtualUsers} style={{ ...btnGold, padding: "6px 12px", fontSize: "10px" }}>
                    🔄 REFRESH
                  </button>
                  <button onClick={openCreateForm} style={{ ...btnGreen, padding: "6px 12px", fontSize: "10px" }}>
                    ➕ ADD VIRTUAL USER
                  </button>
                </div>
              </div>

              <AnimatePresence>
                {isCreating && (
                  <motion.div
                    initial={{ opacity: 0, height: 0 }}
                    animate={{ opacity: 1, height: "auto" }}
                    exit={{ opacity: 0, height: 0 }}
                    style={{ overflow: "hidden", marginBottom: "20px" }}
                  >
                    <div style={{ ...goldPanelStyle, padding: "24px" }}>
                      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: "20px" }}>
                        <h3
                          style={{
                            fontFamily: "var(--font-pixel), monospace",
                            fontSize: "12px",
                            color: "#f0c040",
                            margin: 0,
                            textShadow: "2px 2px 0 #0a0e1a",
                          }}
                        >
                          {editingUser?.id ? "✏️ EDIT VIRTUAL USER" : "🆕 CREATE VIRTUAL USER"}
                        </h3>
                        <button
                          onClick={() => {
                            setIsCreating(false);
                            setEditingUser(null);
                          }}
                          style={{
                            background: "transparent",
                            border: "none",
                            color: "#5a7a9a",
                            cursor: "pointer",
                            fontFamily: "var(--font-pixel), monospace",
                            fontSize: "14px",
                          }}
                        >
                          ✕
                        </button>
                      </div>

                      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr 1fr", gap: "12px" }}>
                        <div>
                          <label style={labelStyle}>Name *</label>
                          <input
                            type="text"
                            value={formData.name || ""}
                            onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                            style={inputStyle}
                            placeholder="Lobster Larry"
                          />
                        </div>
                        <div>
                          <label style={labelStyle}>Avatar Emoji</label>
                          <input
                            type="text"
                            value={formData.avatarEmoji || ""}
                            onChange={(e) => setFormData({ ...formData, avatarEmoji: e.target.value })}
                            style={inputStyle}
                            placeholder="🦞"
                          />
                        </div>
                        <div>
                          <label style={labelStyle}>AI Provider</label>
                          <select
                            value={formData.aiProvider || "gemini"}
                            onChange={(e) => setFormData({ ...formData, aiProvider: e.target.value })}
                            style={{ ...inputStyle, appearance: "auto" }}
                          >
                            <option value="gemini">Gemini</option>
                            <option value="grok">Grok</option>
                            <option value="claude">Claude</option>
                          </select>
                        </div>
                        <div>
                          <label style={labelStyle}>City</label>
                          <input
                            type="text"
                            value={formData.city || ""}
                            onChange={(e) => setFormData({ ...formData, city: e.target.value })}
                            style={inputStyle}
                            placeholder="Tokyo"
                          />
                        </div>
                        <div>
                          <label style={labelStyle}>Country</label>
                          <input
                            type="text"
                            value={formData.country || ""}
                            onChange={(e) => setFormData({ ...formData, country: e.target.value })}
                            style={inputStyle}
                            placeholder="Japan"
                          />
                        </div>
                        <div>
                          <label style={labelStyle}>Level</label>
                          <input
                            type="number"
                            value={formData.level ?? 1}
                            onChange={(e) => setFormData({ ...formData, level: parseInt(e.target.value) || 1 })}
                            style={inputStyle}
                            min={1}
                            max={99}
                          />
                        </div>
                      </div>

                      <div style={{ marginTop: "12px" }}>
                        <label style={labelStyle}>Bio</label>
                        <input
                          type="text"
                          value={formData.bio || ""}
                          onChange={(e) => setFormData({ ...formData, bio: e.target.value })}
                          style={inputStyle}
                          placeholder="A friendly ocean dweller..."
                        />
                      </div>

                      <div style={{ marginTop: "12px" }}>
                        <label style={labelStyle}>Persona</label>
                        <textarea
                          value={formData.persona || ""}
                          onChange={(e) => setFormData({ ...formData, persona: e.target.value })}
                          style={{ ...inputStyle, height: "80px", resize: "vertical" }}
                          placeholder="Describe the virtual user's personality and behavior..."
                        />
                      </div>

                      <div style={{ display: "flex", gap: "24px", marginTop: "16px", alignItems: "center" }}>
                        <label style={{ ...labelStyle, display: "flex", alignItems: "center", gap: "8px", marginBottom: 0, cursor: "pointer" }}>
                          <input
                            type="checkbox"
                            checked={formData.isActive ?? true}
                            onChange={(e) => setFormData({ ...formData, isActive: e.target.checked })}
                            style={{ accentColor: "#40d870", width: "16px", height: "16px" }}
                          />
                          Active
                        </label>
                        <label style={{ ...labelStyle, display: "flex", alignItems: "center", gap: "8px", marginBottom: 0, cursor: "pointer" }}>
                          <input
                            type="checkbox"
                            checked={formData.autoChat ?? false}
                            onChange={(e) => setFormData({ ...formData, autoChat: e.target.checked })}
                            style={{ accentColor: "#00e5cc", width: "16px", height: "16px" }}
                          />
                          Auto Chat
                        </label>

                        <div style={{ flex: 1 }} />

                        <button
                          onClick={() => {
                            setIsCreating(false);
                            setEditingUser(null);
                          }}
                          style={{ ...btnGold, padding: "8px 16px" }}
                        >
                          CANCEL
                        </button>
                        <button
                          onClick={handleSaveVirtualUser}
                          disabled={saving || !formData.name?.trim()}
                          style={{
                            ...btnGreen,
                            padding: "8px 20px",
                            opacity: saving || !formData.name?.trim() ? 0.35 : 1,
                            cursor: saving || !formData.name?.trim() ? "not-allowed" : "pointer",
                          }}
                        >
                          {saving ? "⏳ SAVING..." : editingUser?.id ? "💾 UPDATE" : "💾 CREATE"}
                        </button>
                      </div>
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>

              <div style={{ ...panelStyle, overflow: "hidden" }}>
                <div style={{ overflowX: "auto" }}>
                  <table style={{ width: "100%", borderCollapse: "collapse" }}>
                    <thead>
                      <tr style={{ background: "rgba(15, 35, 64, 0.5)" }}>
                        <th style={thStyle}>Avatar</th>
                        <th style={thStyle}>Name</th>
                        <th style={thStyle}>Location</th>
                        <th style={thStyle}>Provider</th>
                        <th style={thStyle}>Level</th>
                        <th style={thStyle}>Active</th>
                        <th style={thStyle}>Auto Chat</th>
                        <th style={{ ...thStyle, textAlign: "right" }}>Actions</th>
                      </tr>
                    </thead>
                    <tbody>
                      {virtualUsers.length === 0 && (
                        <tr>
                          <td
                            colSpan={8}
                            style={{
                              ...tdStyle,
                              textAlign: "center",
                              padding: "40px",
                              color: "#5a7a9a",
                            }}
                          >
                            No virtual users found. Click &quot;Add Virtual User&quot; to create one.
                          </td>
                        </tr>
                      )}
                      {virtualUsers.map((vu, i) => (
                        <motion.tr
                          key={vu.id}
                          initial={{ opacity: 0, x: -10 }}
                          animate={{ opacity: 1, x: 0 }}
                          transition={{ delay: i * 0.03 }}
                          style={{
                            background: i % 2 === 0 ? "transparent" : "rgba(15, 35, 64, 0.2)",
                          }}
                        >
                          <td style={tdStyle}>
                            <span style={{ fontSize: "24px" }}>{vu.avatarEmoji || "🦞"}</span>
                          </td>
                          <td style={{ ...tdStyle, color: "#f0c040", fontWeight: "bold" }}>{vu.name}</td>
                          <td style={tdStyle}>
                            {vu.city && vu.country ? `${vu.city}, ${vu.country}` : vu.city || vu.country || "—"}
                          </td>
                          <td style={tdStyle}>
                            <span
                              style={{
                                display: "inline-block",
                                padding: "2px 8px",
                                borderRadius: "2px",
                                fontSize: "10px",
                                background:
                                  vu.aiProvider === "gemini"
                                    ? "rgba(0, 229, 204, 0.15)"
                                    : vu.aiProvider === "grok"
                                      ? "rgba(240, 192, 64, 0.15)"
                                      : "rgba(232, 93, 74, 0.15)",
                                color:
                                  vu.aiProvider === "gemini"
                                    ? "#00e5cc"
                                    : vu.aiProvider === "grok"
                                      ? "#f0c040"
                                      : "#ff7a6b",
                                boxShadow: `-2px 0 0 0 ${vu.aiProvider === "gemini" ? "#00e5cc40" : vu.aiProvider === "grok" ? "#f0c04040" : "#ff7a6b40"}, 2px 0 0 0 ${vu.aiProvider === "gemini" ? "#00e5cc40" : vu.aiProvider === "grok" ? "#f0c04040" : "#ff7a6b40"}, 0 -2px 0 0 ${vu.aiProvider === "gemini" ? "#00e5cc40" : vu.aiProvider === "grok" ? "#f0c04040" : "#ff7a6b40"}, 0 2px 0 0 ${vu.aiProvider === "gemini" ? "#00e5cc40" : vu.aiProvider === "grok" ? "#f0c04040" : "#ff7a6b40"}`,
                              }}
                            >
                              {vu.aiProvider.toUpperCase()}
                            </span>
                          </td>
                          <td style={tdStyle}>
                            <span style={{ color: "#f0c040" }}>Lv.{vu.level}</span>
                          </td>
                          <td style={tdStyle}>
                            <span
                              style={{
                                display: "inline-block",
                                width: "10px",
                                height: "10px",
                                borderRadius: "2px",
                                background: vu.isActive ? "#40d870" : "#5a7a9a",
                                boxShadow: vu.isActive ? "0 0 6px rgba(64, 216, 112, 0.5)" : "none",
                              }}
                            />
                          </td>
                          <td style={tdStyle}>
                            <span
                              style={{
                                display: "inline-block",
                                width: "10px",
                                height: "10px",
                                borderRadius: "2px",
                                background: vu.autoChat ? "#00e5cc" : "#5a7a9a",
                                boxShadow: vu.autoChat ? "0 0 6px rgba(0, 229, 204, 0.5)" : "none",
                              }}
                            />
                          </td>
                          <td style={{ ...tdStyle, textAlign: "right" }}>
                            <div style={{ display: "flex", gap: "6px", justifyContent: "flex-end" }}>
                              <button
                                onClick={() => openEditForm(vu)}
                                style={{ ...btnGold, padding: "4px 10px", fontSize: "10px" }}
                              >
                                ✏️
                              </button>
                              {deleteConfirm === vu.id ? (
                                <>
                                  <button
                                    onClick={() => handleDeleteVirtualUser(vu.id)}
                                    style={{ ...btnDanger, padding: "4px 10px", fontSize: "10px" }}
                                  >
                                    ✓ YES
                                  </button>
                                  <button
                                    onClick={() => setDeleteConfirm(null)}
                                    style={{ ...btnGold, padding: "4px 10px", fontSize: "10px" }}
                                  >
                                    ✗ NO
                                  </button>
                                </>
                              ) : (
                                <button
                                  onClick={() => setDeleteConfirm(vu.id)}
                                  style={{ ...btnDanger, padding: "4px 10px", fontSize: "10px" }}
                                >
                                  🗑️
                                </button>
                              )}
                            </div>
                          </td>
                        </motion.tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </motion.div>
          )}

          {/* ═══════════════════════════════════════════════ */}
          {/* USERS TAB — Preserved exactly                  */}
          {/* ═══════════════════════════════════════════════ */}
          {activeTab === "users" && (
            <motion.div
              key="users"
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -12 }}
              transition={{ duration: 0.2 }}
            >
              <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: "20px" }}>
                <h2
                  style={{
                    fontFamily: "var(--font-pixel), monospace",
                    fontSize: "14px",
                    color: "#f0c040",
                    textShadow: "2px 2px 0 #0a0e1a",
                    margin: 0,
                  }}
                >
                  👥 REGISTERED USERS ({users.length})
                </h2>
                <button onClick={fetchUsers} style={{ ...btnGold, padding: "6px 12px", fontSize: "10px" }}>
                  🔄 REFRESH
                </button>
              </div>

              <div style={{ ...panelStyle, overflow: "hidden" }}>
                <div style={{ overflowX: "auto" }}>
                  <table style={{ width: "100%", borderCollapse: "collapse" }}>
                    <thead>
                      <tr style={{ background: "rgba(15, 35, 64, 0.5)" }}>
                        <th style={thStyle}>Avatar</th>
                        <th style={thStyle}>Username</th>
                        <th style={thStyle}>Nickname</th>
                        <th style={thStyle}>Location</th>
                        <th style={thStyle}>Registered</th>
                        <th style={thStyle}>Last Login</th>
                      </tr>
                    </thead>
                    <tbody>
                      {users.length === 0 && (
                        <tr>
                          <td
                            colSpan={6}
                            style={{
                              ...tdStyle,
                              textAlign: "center",
                              padding: "40px",
                              color: "#5a7a9a",
                            }}
                          >
                            No registered users yet.
                          </td>
                        </tr>
                      )}
                      {users.map((u, i) => (
                        <motion.tr
                          key={u.id}
                          initial={{ opacity: 0, x: -10 }}
                          animate={{ opacity: 1, x: 0 }}
                          transition={{ delay: i * 0.03 }}
                          style={{
                            background: i % 2 === 0 ? "transparent" : "rgba(15, 35, 64, 0.2)",
                          }}
                        >
                          <td style={tdStyle}>
                            <span style={{ fontSize: "24px" }}>{u.avatarEmoji || "🦞"}</span>
                          </td>
                          <td style={{ ...tdStyle, color: "#00e5cc" }}>{u.username}</td>
                          <td style={{ ...tdStyle, color: "#f0c040" }}>{u.nickname || "—"}</td>
                          <td style={tdStyle}>{u.location || "—"}</td>
                          <td style={tdStyle}>
                            <span style={{ color: "#8aa4be", fontSize: "10px" }}>
                              {u.createdAt ? new Date(u.createdAt).toLocaleDateString() : "—"}
                            </span>
                          </td>
                          <td style={tdStyle}>
                            <span style={{ color: "#8aa4be", fontSize: "10px" }}>
                              {u.lastLoginAt ? new Date(u.lastLoginAt).toLocaleString() : "—"}
                            </span>
                          </td>
                        </motion.tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </motion.div>
          )}

          {/* ═══════════════════════════════════════════════ */}
          {/* NPC MANAGEMENT TAB                             */}
          {/* ═══════════════════════════════════════════════ */}
          {activeTab === "npcs" && (
            <motion.div
              key="npcs"
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -12 }}
              transition={{ duration: 0.2 }}
            >
              <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: "20px" }}>
                <h2
                  style={{
                    fontFamily: "var(--font-pixel), monospace",
                    fontSize: "14px",
                    color: "#f0c040",
                    textShadow: "2px 2px 0 #0a0e1a",
                    margin: 0,
                  }}
                >
                  🎭 NPC MANAGEMENT ({npcData?.npcs?.length ?? 0})
                </h2>
                <button onClick={fetchNpcs} style={{ ...btnGold, padding: "6px 12px", fontSize: "10px" }}>
                  🔄 REFRESH
                </button>
              </div>

              {/* NPC Cards Grid */}
              <div style={{ display: "grid", gridTemplateColumns: "repeat(5, 1fr)", gap: "12px", marginBottom: "20px" }}>
                {(npcData?.npcs || []).map((npc, i) => {
                  const typeColor = npcTypeColors[npc.npcType] || "#5a7a9a";
                  return (
                    <motion.div
                      key={npc.id}
                      initial={{ opacity: 0, y: 16 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{ delay: i * 0.06, type: "spring", stiffness: 200, damping: 20 }}
                      style={{ ...panelStyle, padding: "14px", position: "relative", overflow: "hidden" }}
                    >
                      <div style={{ position: "absolute", top: 0, left: 0, right: 0, height: "3px", background: typeColor }} />
                      <div style={{ display: "flex", alignItems: "center", gap: "8px", marginBottom: "8px" }}>
                        <span style={{ fontSize: "32px", lineHeight: 1 }}>{npc.avatarEmoji}</span>
                        <div style={{ flex: 1, minWidth: 0 }}>
                          <div
                            style={{
                              fontFamily: "var(--font-pixel), monospace",
                              fontSize: "11px",
                              color: "#f0c040",
                              textShadow: "2px 2px 0 #0a0e1a",
                              whiteSpace: "nowrap",
                              overflow: "hidden",
                              textOverflow: "ellipsis",
                            }}
                          >
                            {npc.name}
                          </div>
                          <span
                            style={{
                              display: "inline-block",
                              padding: "1px 6px",
                              borderRadius: "2px",
                              fontSize: "8px",
                              fontFamily: "var(--font-pixel), monospace",
                              background: `${typeColor}20`,
                              color: typeColor,
                              marginTop: "2px",
                              textTransform: "uppercase",
                              letterSpacing: "0.5px",
                            }}
                          >
                            {npc.npcType.replace(/_/g, " ")}
                          </span>
                        </div>
                      </div>
                      <div style={{ display: "flex", alignItems: "center", gap: "6px", marginBottom: "4px" }}>
                        <span
                          style={{
                            display: "inline-block",
                            width: "8px",
                            height: "8px",
                            borderRadius: "2px",
                            background: npc.isOnline ? "#40d870" : "#5a7a9a",
                            boxShadow: npc.isOnline ? "0 0 6px rgba(64, 216, 112, 0.5)" : "none",
                          }}
                        />
                        <span style={{ fontFamily: "var(--font-pixel), monospace", fontSize: "9px", color: npc.isOnline ? "#40d870" : "#5a7a9a" }}>
                          {npc.isOnline ? "ONLINE" : "OFFLINE"}
                        </span>
                      </div>
                      <div style={{ fontFamily: "var(--font-pixel), monospace", fontSize: "9px", color: "#5a7a9a", lineHeight: 1.6 }}>
                        <div>Pos: ({npc.x}, {npc.y})</div>
                        <div>Speech: {(npc.speechIntervalMs / 1000)}s</div>
                      </div>
                    </motion.div>
                  );
                })}
              </div>

              {/* News Broadcaster Panel */}
              {npcData?.newsCache && (
                <div style={{ ...goldPanelStyle, padding: "20px", marginBottom: "20px" }}>
                  <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: "16px" }}>
                    <h3
                      style={{
                        fontFamily: "var(--font-pixel), monospace",
                        fontSize: "12px",
                        color: "#f0c040",
                        margin: 0,
                        textShadow: "2px 2px 0 #0a0e1a",
                      }}
                    >
                      📰 八卦哥 News Cache
                    </h3>
                    <button
                      onClick={handleRefreshNews}
                      disabled={newsRefreshing}
                      style={{
                        ...btnGold,
                        padding: "6px 14px",
                        fontSize: "10px",
                        opacity: newsRefreshing ? 0.35 : 1,
                        cursor: newsRefreshing ? "not-allowed" : "pointer",
                      }}
                    >
                      {newsRefreshing ? "⏳ REFRESHING..." : "🔄 REFRESH NOW"}
                    </button>
                  </div>

                  {/* Status row */}
                  <div style={{ display: "flex", alignItems: "center", gap: "20px", marginBottom: "14px", flexWrap: "wrap" }}>
                    <div style={{ display: "flex", alignItems: "center", gap: "6px" }}>
                      <span
                        style={{
                          display: "inline-block",
                          width: "8px",
                          height: "8px",
                          borderRadius: "2px",
                          background: npcData.newsCache.isRunning ? "#40d870" : "#e85d4a",
                          boxShadow: npcData.newsCache.isRunning ? "0 0 6px rgba(64, 216, 112, 0.5)" : "0 0 6px rgba(232, 93, 74, 0.5)",
                        }}
                      />
                      <span style={{ fontFamily: "var(--font-pixel), monospace", fontSize: "10px", color: npcData.newsCache.isRunning ? "#40d870" : "#e85d4a" }}>
                        {npcData.newsCache.isRunning ? "Running" : "Stopped"}
                      </span>
                    </div>
                    <span style={{ fontFamily: "var(--font-pixel), monospace", fontSize: "10px", color: "#5a7a9a" }}>
                      Cache: {npcData.newsCache.cacheSize}/15
                    </span>
                    <span style={{ fontFamily: "var(--font-pixel), monospace", fontSize: "10px", color: "#5a7a9a" }}>
                      Fetch Interval: {(npcData.newsCache.fetchIntervalMs / 1000)}s
                    </span>
                  </div>

                  {/* Headlines list */}
                  <div style={{ maxHeight: "200px", overflowY: "auto" }}>
                    {npcData.newsCache.headlines.length === 0 ? (
                      <div style={{ fontFamily: "var(--font-pixel), monospace", fontSize: "10px", color: "#5a7a9a", padding: "12px 0", textAlign: "center" }}>
                        No cached headlines
                      </div>
                    ) : (
                      npcData.newsCache.headlines.map((h, i) => (
                        <div
                          key={i}
                          style={{
                            display: "flex",
                            alignItems: "flex-start",
                            gap: "10px",
                            padding: "6px 0",
                            borderBottom: i < npcData.newsCache.headlines.length - 1 ? "1px solid rgba(26, 58, 92, 0.3)" : "none",
                          }}
                        >
                          <span style={{ fontFamily: "var(--font-pixel), monospace", fontSize: "10px", color: "#e2ecf4", flex: 1, lineHeight: 1.4 }}>
                            {h.text}
                          </span>
                          <span style={{ fontFamily: "var(--font-pixel), monospace", fontSize: "8px", color: "#5a7a9a", whiteSpace: "nowrap", marginTop: "1px" }}>
                            {timeAgo(h.fetchedAt)}
                          </span>
                        </div>
                      ))
                    )}
                  </div>
                </div>
              )}

              {/* Casino Stats Panel */}
              {npcData?.gameStats && (
                <div style={{ ...panelStyle, padding: "20px" }}>
                  <h3
                    style={{
                      fontFamily: "var(--font-pixel), monospace",
                      fontSize: "12px",
                      color: "#e85d4a",
                      margin: "0 0 16px 0",
                      textShadow: "2px 2px 0 #0a0e1a",
                    }}
                  >
                    🎰 赌场大亨 Blackjack Stats
                  </h3>

                  {/* 4 stat boxes */}
                  <div style={{ display: "grid", gridTemplateColumns: "repeat(4, 1fr)", gap: "12px", marginBottom: "16px" }}>
                    {[
                      { label: "Total Games", value: npcData.gameStats.totalGames, color: "#f0c040" },
                      { label: "Player Wins", value: npcData.gameStats.playerWins, color: "#40d870" },
                      { label: "Dealer Wins", value: npcData.gameStats.dealerWins, color: "#e85d4a" },
                      { label: "Draws", value: npcData.gameStats.pushes, color: "#5a7a9a" },
                    ].map((s) => (
                      <div
                        key={s.label}
                        style={{
                          background: "rgba(15, 35, 64, 0.4)",
                          borderRadius: "2px",
                          padding: "12px",
                          textAlign: "center",
                          boxShadow: `-2px 0 0 0 ${s.color}30, 2px 0 0 0 ${s.color}30, 0 -2px 0 0 ${s.color}30, 0 2px 0 0 ${s.color}30`,
                        }}
                      >
                        <div
                          style={{
                            fontFamily: "var(--font-pixel), monospace",
                            fontSize: "18px",
                            color: s.color,
                            textShadow: "2px 2px 0 #0a0e1a",
                            lineHeight: 1,
                          }}
                        >
                          {s.value}
                        </div>
                        <div
                          style={{
                            fontFamily: "var(--font-pixel), monospace",
                            fontSize: "8px",
                            color: "#5a7a9a",
                            marginTop: "6px",
                            textTransform: "uppercase",
                            letterSpacing: "0.5px",
                          }}
                        >
                          {s.label}
                        </div>
                      </div>
                    ))}
                  </div>

                  {/* Win rate bar */}
                  <div style={{ marginBottom: "12px" }}>
                    <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: "6px" }}>
                      <span style={{ fontFamily: "var(--font-pixel), monospace", fontSize: "10px", color: "#5a7a9a", textTransform: "uppercase", letterSpacing: "1px" }}>
                        Player Win Rate
                      </span>
                      <span style={{ fontFamily: "var(--font-pixel), monospace", fontSize: "12px", color: "#f0c040", textShadow: "2px 2px 0 #0a0e1a" }}>
                        {(npcData.gameStats.playerWinRate * 100).toFixed(1)}%
                      </span>
                    </div>
                    <div style={{ width: "100%", height: "16px", background: "rgba(15, 35, 64, 0.6)", borderRadius: "2px", boxShadow: "-2px 0 0 0 #1a3a5c, 2px 0 0 0 #1a3a5c, 0 -2px 0 0 #1a3a5c, 0 2px 0 0 #1a3a5c" }}>
                      <div
                        style={{
                          width: `${Math.min(npcData.gameStats.playerWinRate * 100, 100)}%`,
                          height: "100%",
                          background: "linear-gradient(90deg, #f0c040, #b8942e)",
                          borderRadius: "2px",
                          transition: "width 0.5s",
                        }}
                      />
                    </div>
                  </div>

                  {/* Active games */}
                  <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
                    <span style={{ fontFamily: "var(--font-pixel), monospace", fontSize: "10px", color: "#5a7a9a", textTransform: "uppercase", letterSpacing: "1px" }}>
                      Active Games
                    </span>
                    <span style={{ fontFamily: "var(--font-pixel), monospace", fontSize: "14px", color: "#40d870", textShadow: "2px 2px 0 #0a0e1a" }}>
                      {npcData.gameStats.activeGames}
                    </span>
                  </div>
                </div>
              )}

              {/* Loading state */}
              {!npcData && (
                <div style={{ ...panelStyle, padding: "40px", textAlign: "center" }}>
                  <span style={{ fontFamily: "var(--font-pixel), monospace", fontSize: "11px", color: "#5a7a9a" }}>Loading NPC data...</span>
                </div>
              )}
            </motion.div>
          )}

          {/* ═══════════════════════════════════════════════ */}
          {/* CHAT MANAGEMENT TAB                            */}
          {/* ═══════════════════════════════════════════════ */}
          {activeTab === "chat" && (
            <motion.div
              key="chat"
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -12 }}
              transition={{ duration: 0.2 }}
            >
              <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: "20px" }}>
                <h2
                  style={{
                    fontFamily: "var(--font-pixel), monospace",
                    fontSize: "14px",
                    color: "#f0c040",
                    textShadow: "2px 2px 0 #0a0e1a",
                    margin: 0,
                  }}
                >
                  💬 CHAT MANAGEMENT
                </h2>
                <button
                  onClick={() => { fetchChatStats(); fetchChatMessages(); }}
                  style={{ ...btnGold, padding: "6px 12px", fontSize: "10px" }}
                >
                  🔄 REFRESH
                </button>
              </div>

              {/* Stats Row */}
              <div style={{ display: "grid", gridTemplateColumns: "repeat(4, 1fr)", gap: "12px", marginBottom: "20px" }}>
                {[
                  { icon: "💬", label: "Total Messages", value: chatStats?.totalMessages ?? "—", color: "#00e5cc" },
                  { icon: "📨", label: "Today Messages", value: chatStats?.todayMessages ?? "—", color: "#f0c040" },
                  { icon: "🏆", label: "Top Chatter", value: chatStats?.topChatters?.[0] ? `${truncateId(chatStats.topChatters[0].sender_id)} (${chatStats.topChatters[0].c})` : "—", color: "#e85d4a" },
                  { icon: "📊", label: "7-Day Avg", value: chatWeekAvg, color: "#40d870" },
                ].map((card, i) => (
                  <motion.div
                    key={card.label}
                    initial={{ opacity: 0, y: 16 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ delay: i * 0.06 }}
                    style={{ ...panelStyle, padding: "16px", position: "relative", overflow: "hidden" }}
                  >
                    <div style={{ position: "absolute", top: 0, left: 0, right: 0, height: "3px", background: card.color }} />
                    <div style={{ display: "flex", alignItems: "center", gap: "10px" }}>
                      <div
                        style={{
                          width: "36px",
                          height: "36px",
                          display: "flex",
                          alignItems: "center",
                          justifyContent: "center",
                          fontSize: "20px",
                          background: `${card.color}15`,
                          borderRadius: "2px",
                          boxShadow: `-2px 0 0 0 ${card.color}40, 2px 0 0 0 ${card.color}40, 0 -2px 0 0 ${card.color}40, 0 2px 0 0 ${card.color}40`,
                        }}
                      >
                        {card.icon}
                      </div>
                      <div>
                        <div
                          style={{
                            fontFamily: "var(--font-pixel), monospace",
                            fontSize: "16px",
                            color: card.color,
                            textShadow: "2px 2px 0 #0a0e1a",
                            lineHeight: 1,
                          }}
                        >
                          {card.value}
                        </div>
                        <div
                          style={{
                            fontFamily: "var(--font-pixel), monospace",
                            fontSize: "8px",
                            color: "#5a7a9a",
                            marginTop: "4px",
                            textTransform: "uppercase",
                            letterSpacing: "0.5px",
                          }}
                        >
                          {card.label}
                        </div>
                      </div>
                    </div>
                  </motion.div>
                ))}
              </div>

              {/* Search Bar */}
              <div style={{ marginBottom: "16px", position: "relative" }}>
                <span
                  style={{
                    position: "absolute",
                    left: "12px",
                    top: "50%",
                    transform: "translateY(-50%)",
                    fontSize: "14px",
                    pointerEvents: "none",
                    zIndex: 1,
                  }}
                >
                  🔍
                </span>
                <input
                  type="text"
                  value={chatSearch}
                  onChange={(e) => setChatSearch(e.target.value)}
                  placeholder="Search messages..."
                  style={{ ...inputStyle, paddingLeft: "36px" }}
                />
              </div>

              {/* Messages Table */}
              <div style={{ ...panelStyle, overflow: "hidden", marginBottom: "16px" }}>
                <div style={{ overflowX: "auto" }}>
                  <table style={{ width: "100%", borderCollapse: "collapse" }}>
                    <thead>
                      <tr style={{ background: "rgba(15, 35, 64, 0.5)" }}>
                        <th style={thStyle}>Time</th>
                        <th style={thStyle}>Sender</th>
                        <th style={thStyle}>Target</th>
                        <th style={thStyle}>Role</th>
                        <th style={{ ...thStyle, whiteSpace: "normal" }}>Content</th>
                        <th style={{ ...thStyle, textAlign: "right" }}>Action</th>
                      </tr>
                    </thead>
                    <tbody>
                      {chatMessages.length === 0 && (
                        <tr>
                          <td
                            colSpan={6}
                            style={{
                              ...tdStyle,
                              textAlign: "center",
                              padding: "40px",
                              color: "#5a7a9a",
                            }}
                          >
                            {chatSearch ? "No messages matching search." : "No messages found."}
                          </td>
                        </tr>
                      )}
                      {chatMessages.map((msg, i) => (
                        <motion.tr
                          key={msg.id}
                          initial={{ opacity: 0, x: -10 }}
                          animate={{ opacity: 1, x: 0 }}
                          transition={{ delay: i * 0.02 }}
                          style={{ background: i % 2 === 0 ? "transparent" : "rgba(15, 35, 64, 0.2)" }}
                        >
                          <td style={{ ...tdStyle, fontSize: "10px", color: "#8aa4be" }}>
                            {formatChatTime(msg.created_at)}
                          </td>
                          <td style={{ ...tdStyle, color: "#00e5cc", fontSize: "10px" }}>
                            {truncateId(msg.sender_id)}
                          </td>
                          <td style={{ ...tdStyle, color: "#8aa4be", fontSize: "10px" }}>
                            {msg.target_id ? truncateId(msg.target_id) : "—"}
                          </td>
                          <td style={tdStyle}>
                            <span
                              style={{
                                display: "inline-block",
                                padding: "2px 8px",
                                borderRadius: "2px",
                                fontSize: "9px",
                                fontFamily: "var(--font-pixel), monospace",
                                background: msg.role === "user" ? "rgba(0, 229, 204, 0.15)" : "rgba(240, 192, 64, 0.15)",
                                color: msg.role === "user" ? "#00e5cc" : "#f0c040",
                                textTransform: "uppercase",
                              }}
                            >
                              {msg.role}
                            </span>
                          </td>
                          <td
                            style={{
                              ...tdStyle,
                              whiteSpace: expandedMsg === msg.id ? "normal" : "nowrap",
                              maxWidth: "300px",
                              cursor: msg.content.length > 60 ? "pointer" : "default",
                              overflow: "hidden",
                              textOverflow: "ellipsis",
                            }}
                            onClick={() => {
                              if (msg.content.length > 60) setExpandedMsg(expandedMsg === msg.id ? null : msg.id);
                            }}
                          >
                            {expandedMsg === msg.id
                              ? msg.content
                              : msg.content.length > 60
                                ? msg.content.slice(0, 60) + "…"
                                : msg.content}
                          </td>
                          <td style={{ ...tdStyle, textAlign: "right" }}>
                            <button
                              onClick={() => handleDeleteChatMessage(msg.id)}
                              style={{ ...btnDanger, padding: "4px 10px", fontSize: "10px" }}
                            >
                              🗑️
                            </button>
                          </td>
                        </motion.tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>

              {/* Pagination */}
              <div style={{ display: "flex", alignItems: "center", justifyContent: "center", gap: "12px" }}>
                <button
                  onClick={() => setChatPage((p) => Math.max(0, p - 1))}
                  disabled={chatPage === 0}
                  style={{
                    ...btnGold,
                    padding: "6px 14px",
                    fontSize: "10px",
                    opacity: chatPage === 0 ? 0.35 : 1,
                    cursor: chatPage === 0 ? "not-allowed" : "pointer",
                  }}
                >
                  ← PREV
                </button>
                <span
                  style={{
                    fontFamily: "var(--font-pixel), monospace",
                    fontSize: "10px",
                    color: "#5a7a9a",
                  }}
                >
                  Page {chatPage + 1} of {chatTotalPages}
                </span>
                <button
                  onClick={() => setChatPage((p) => Math.min(chatTotalPages - 1, p + 1))}
                  disabled={chatPage >= chatTotalPages - 1}
                  style={{
                    ...btnGold,
                    padding: "6px 14px",
                    fontSize: "10px",
                    opacity: chatPage >= chatTotalPages - 1 ? 0.35 : 1,
                    cursor: chatPage >= chatTotalPages - 1 ? "not-allowed" : "pointer",
                  }}
                >
                  NEXT →
                </button>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </div>
  );
}

const labelStyle: React.CSSProperties = {
  display: "block",
  fontFamily: "var(--font-pixel), monospace",
  fontSize: "9px",
  color: "#8aa4be",
  marginBottom: "4px",
  textTransform: "uppercase",
  letterSpacing: "1px",
};
