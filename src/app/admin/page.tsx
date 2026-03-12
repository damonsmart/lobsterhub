"use client";

import { useState, useEffect, useCallback } from "react";
import { motion, AnimatePresence } from "framer-motion";

interface Stats {
  totalUsers: number;
  totalLobsters: number;
  onlineLobsters: number;
  totalVirtualUsers: number;
  activeVirtualUsers: number;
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

type Tab = "stats" | "virtual-users" | "users";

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

export default function AdminPage() {
  const [isLoggedIn, setIsLoggedIn] = useState(false);
  const [password, setPassword] = useState("");
  const [loginError, setLoginError] = useState("");
  const [loginLoading, setLoginLoading] = useState(false);
  const [checkingAuth, setCheckingAuth] = useState(true);

  const [activeTab, setActiveTab] = useState<Tab>("stats");
  const [stats, setStats] = useState<Stats | null>(null);
  const [virtualUsers, setVirtualUsers] = useState<VirtualUser[]>([]);
  const [users, setUsers] = useState<User[]>([]);
  const [editingUser, setEditingUser] = useState<Partial<VirtualUser> | null>(null);
  const [isCreating, setIsCreating] = useState(false);
  const [formData, setFormData] = useState<Partial<VirtualUser>>(EMPTY_FORM);
  const [saving, setSaving] = useState(false);
  const [deleteConfirm, setDeleteConfirm] = useState<string | null>(null);

  const fetchStats = useCallback(async () => {
    try {
      const res = await fetch("/api/admin/stats");
      if (res.ok) {
        const data = await res.json();
        setStats(data);
      }
    } catch {}
  }, []);

  const fetchVirtualUsers = useCallback(async () => {
    try {
      const res = await fetch("/api/admin/virtual-users");
      if (res.ok) {
        const data = await res.json();
        setVirtualUsers(data.virtualUsers || []);
      }
    } catch {}
  }, []);

  const fetchUsers = useCallback(async () => {
    try {
      const res = await fetch("/api/admin/users");
      if (res.ok) {
        const data = await res.json();
        setUsers(data.users || []);
      }
    } catch {}
  }, []);

  useEffect(() => {
    (async () => {
      try {
        const res = await fetch("/api/admin/stats");
        if (res.ok) {
          setIsLoggedIn(true);
          const data = await res.json();
          setStats(data);
        }
      } catch {}
      setCheckingAuth(false);
    })();
  }, []);

  useEffect(() => {
    if (!isLoggedIn) return;
    if (activeTab === "stats") fetchStats();
    if (activeTab === "virtual-users") fetchVirtualUsers();
    if (activeTab === "users") fetchUsers();
  }, [isLoggedIn, activeTab, fetchStats, fetchVirtualUsers, fetchUsers]);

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
    } catch {}
    setSaving(false);
  };

  const handleDeleteVirtualUser = async (id: string) => {
    try {
      const res = await fetch(`/api/admin/virtual-users/${id}`, { method: "DELETE" });
      if (res.ok) {
        await fetchVirtualUsers();
        setDeleteConfirm(null);
      }
    } catch {}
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

  const tabs: { key: Tab; label: string; icon: string }[] = [
    { key: "stats", label: "STATS", icon: "📊" },
    { key: "virtual-users", label: "VIRTUAL USERS", icon: "🤖" },
    { key: "users", label: "USERS", icon: "👥" },
  ];

  const statCards: { key: keyof Stats; label: string; icon: string; color: string }[] = [
    { key: "totalUsers", label: "Total Users", icon: "👥", color: "#00e5cc" },
    { key: "totalLobsters", label: "Total Lobsters", icon: "🦞", color: "#e85d4a" },
    { key: "onlineLobsters", label: "Online Now", icon: "🌊", color: "#40d870" },
    { key: "totalVirtualUsers", label: "Virtual Users", icon: "🤖", color: "#f0c040" },
    { key: "activeVirtualUsers", label: "Active Virtual", icon: "⚡", color: "#ff7a6b" },
  ];

  return (
    <div
      style={{
        minHeight: "100vh",
        background: "linear-gradient(180deg, #0a1628 0%, #060d1a 100%)",
        padding: "0",
      }}
    >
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

      <div style={{ maxWidth: "1280px", margin: "0 auto", padding: "24px" }}>
        <AnimatePresence mode="wait">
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
                <button onClick={fetchStats} style={{ ...btnGold, padding: "6px 12px", fontSize: "10px" }}>
                  🔄 REFRESH
                </button>
              </div>

              <div
                style={{
                  display: "grid",
                  gridTemplateColumns: "repeat(auto-fit, minmax(200px, 1fr))",
                  gap: "16px",
                }}
              >
                {statCards.map((card, i) => (
                  <motion.div
                    key={card.key}
                    initial={{ opacity: 0, y: 20 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ delay: i * 0.08, type: "spring", stiffness: 200, damping: 20 }}
                    style={{
                      ...panelStyle,
                      padding: "20px",
                      position: "relative",
                      overflow: "hidden",
                    }}
                  >
                    <div
                      style={{
                        position: "absolute",
                        top: 0,
                        left: 0,
                        right: 0,
                        height: "3px",
                        background: card.color,
                      }}
                    />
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
                          {stats ? stats[card.key] : "—"}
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
                          {card.label}
                        </div>
                      </div>
                    </div>
                  </motion.div>
                ))}
              </div>
            </motion.div>
          )}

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
