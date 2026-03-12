"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { motion } from "framer-motion";
import { useAuth } from "@/contexts/AuthContext";
import { useLanguage } from "@/contexts/LanguageContext";

type Tab = "login" | "register";

export default function LoginPage() {
  const router = useRouter();
  const { login, register, user, loading } = useAuth();
  const { t } = useLanguage();

  const [tab, setTab] = useState<Tab>("login");
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [nickname, setNickname] = useState("");
  const [location, setLocation] = useState("");
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  if (loading) {
    return (
      <div className="h-screen flex items-center justify-center bg-ocean-deep">
        <span className="text-5xl swim-entity">🦞</span>
      </div>
    );
  }

  if (user) {
    router.push("/");
    return null;
  }

  const handleSubmit = async () => {
    setError("");
    const trimUser = username.trim();
    const trimPass = password.trim();

    if (!trimUser || !trimPass) {
      setError(t("login.error.empty"));
      return;
    }

    setSubmitting(true);

    if (tab === "login") {
      const result = await login(trimUser, trimPass);
      if (result.error) {
        setError(result.error);
        setSubmitting(false);
      } else {
        router.push("/");
      }
    } else {
      const trimNick = nickname.trim() || undefined;
      const result = await register(trimUser, trimPass, trimNick, location.trim() || undefined);
      if (result.error) {
        setError(result.error);
        setSubmitting(false);
      } else {
        router.push("/");
      }
    }
  };

  const inputCls =
    "w-full px-4 py-3 text-sm text-text-primary placeholder:text-text-muted/50 focus:outline-none transition-all pixel-border";
  const inputStyle = { background: "rgba(15, 35, 64, 0.5)", borderRadius: "2px" };

  return (
    <div className="h-screen flex items-center justify-center bg-gradient-to-b from-ocean-surface/10 via-ocean-mid/20 to-ocean-deep relative overflow-hidden">
      <div className="absolute inset-0 pointer-events-none overflow-hidden">
        <div
          className="lobby-ambient-fish swim-right"
          style={{ top: "15%", animationDuration: "22s", animationDelay: "0s", opacity: 0.2, position: "absolute" }}
        >
          <span className="text-lg">🐟</span>
        </div>
        <div
          className="lobby-ambient-fish swim-left"
          style={{ top: "55%", animationDuration: "28s", animationDelay: "4s", opacity: 0.15, position: "absolute" }}
        >
          <span className="text-base">🐠</span>
        </div>
        <div
          className="lobby-ambient-fish swim-right"
          style={{ top: "80%", animationDuration: "32s", animationDelay: "10s", opacity: 0.12, position: "absolute" }}
        >
          <span className="text-sm">🐡</span>
        </div>
        <div
          className="lobby-light-ray"
          style={{ left: "15%", animationDelay: "0s" }}
        />
        <div
          className="lobby-light-ray"
          style={{ left: "65%", animationDelay: "4s" }}
        />
      </div>

      <motion.div
        initial={{ opacity: 0, y: 24, scale: 0.95 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        transition={{ type: "spring", stiffness: 180, damping: 20 }}
        className="w-full max-w-sm mx-4 relative z-10"
      >
        <div className="p-8 text-center pixel-panel-gold" style={{ borderRadius: "2px" }}>
          <span className="text-6xl block mb-3 swim-entity">🦞</span>
          <h1 className="text-xl font-bold text-pixel-gold mb-1 pixel-font text-shadow-pixel">
            {t("login.title")}
          </h1>
          <p className="text-[10px] text-text-muted mb-6 pixel-font tracking-wider">
            LOBSTER HUB
          </p>

          <div className="flex mb-6 gap-0">
            <button
              onClick={() => { setTab("login"); setError(""); }}
              className={`flex-1 py-2 text-xs pixel-font transition-all cursor-pointer ${
                tab === "login"
                  ? "text-pixel-gold pixel-border-gold bg-ocean-dark/80"
                  : "text-text-muted pixel-border bg-ocean-mid/30 hover:text-text-secondary"
              }`}
              style={{ borderRadius: "2px" }}
            >
              {t("login.tab.login")}
            </button>
            <div className="w-3" />
            <button
              onClick={() => { setTab("register"); setError(""); }}
              className={`flex-1 py-2 text-xs pixel-font transition-all cursor-pointer ${
                tab === "register"
                  ? "text-pixel-gold pixel-border-gold bg-ocean-dark/80"
                  : "text-text-muted pixel-border bg-ocean-mid/30 hover:text-text-secondary"
              }`}
              style={{ borderRadius: "2px" }}
            >
              {t("login.tab.register")}
            </button>
          </div>

          {error && (
            <motion.div
              initial={{ opacity: 0, y: -8 }}
              animate={{ opacity: 1, y: 0 }}
              className="mb-4 px-3 py-2 text-xs pixel-font text-lobster bg-lobster/10 pixel-border"
              style={{ borderRadius: "2px" }}
            >
              ✖ {error}
            </motion.div>
          )}

          <div className="space-y-3 mb-5">
            <input
              type="text"
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter" && !e.nativeEvent.isComposing) handleSubmit();
              }}
              placeholder={t("login.username")}
              maxLength={30}
              autoFocus
              className={inputCls}
              style={inputStyle}
            />
            <input
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter" && !e.nativeEvent.isComposing) handleSubmit();
              }}
              placeholder={t("login.password")}
              maxLength={60}
              className={inputCls}
              style={inputStyle}
            />
            {tab === "register" && (
              <motion.div
                initial={{ opacity: 0, height: 0 }}
                animate={{ opacity: 1, height: "auto" }}
                exit={{ opacity: 0, height: 0 }}
              >
                <input
                  type="text"
                  value={nickname}
                  onChange={(e) => setNickname(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" && !e.nativeEvent.isComposing) handleSubmit();
                  }}
                  placeholder={t("login.nickname")}
                  maxLength={20}
                  className={inputCls}
                  style={inputStyle}
                />
                <input
                  type="text"
                  value={location}
                  onChange={(e) => setLocation(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" && !e.nativeEvent.isComposing) handleSubmit();
                  }}
                  placeholder={t('login.location')}
                  maxLength={20}
                  className={inputCls}
                  style={inputStyle}
                />
              </motion.div>
            )}
          </div>

          <button
            onClick={handleSubmit}
            disabled={submitting || !username.trim() || !password.trim()}
            className="w-full py-3 text-pixel-gold font-bold text-sm pixel-font text-shadow-pixel disabled:opacity-30 disabled:cursor-not-allowed transition-all cursor-pointer pixel-border-gold hover:bg-pixel-gold/10"
            style={{ background: "rgba(10, 22, 40, 0.9)", borderRadius: "2px" }}
          >
            {submitting
              ? t("login.submitting")
              : tab === "login"
                ? t("login.submit.login")
                : t("login.submit.register")}
          </button>

          <p className="mt-5 text-[9px] text-text-muted/60 pixel-font">
            {tab === "login" ? t("login.hint.no_account") : t("login.hint.has_account")}
          </p>
        </div>
      </motion.div>
    </div>
  );
}
