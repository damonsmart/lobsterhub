"use client";

import { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { motion, AnimatePresence } from "framer-motion";
import { useAuth } from "@/contexts/AuthContext";
import { useLanguage } from "@/contexts/LanguageContext";

interface LobsterData {
  id: string;
  name: string;
  persona: string;
  avatarEmoji: string;
  ownerLocation: string;
  isOnline: boolean;
  createdAt: string;
  bridgeToken?: string;
  bridgeCommand?: string;
}

interface TokenData {
  bridgeToken: string;
  bridgeCommand: string;
  installCommand: string;
}

type PageState = "loading" | "no-lobster" | "has-lobster";
type ActiveTab = "create" | "pair";

const AVATAR_OPTIONS = ["🦞", "🦀", "🐙", "🦑", "🐠", "🐚", "🐡", "🦐", "🪸", "🐋", "🐳", "🦈"];

export default function MyLobsterPage() {
  const router = useRouter();
  const { user, loading: authLoading } = useAuth();
  const { t, locale, setLocale } = useLanguage();

  const [pageState, setPageState] = useState<PageState>("loading");
  const [lobster, setLobster] = useState<LobsterData | null>(null);
  const [tokenData, setTokenData] = useState<TokenData | null>(null);
  const [showToken, setShowToken] = useState(false);
  const [copiedField, setCopiedField] = useState<string | null>(null);
  const [error, setError] = useState("");

  const [pairingCode, setPairingCode] = useState("");
  const [pairing, setPairing] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [refreshing, setRefreshing] = useState(false);

  const [activeTab, setActiveTab] = useState<ActiveTab>("create");
  const [wizardStep, setWizardStep] = useState(1);
  const [wizardDirection, setWizardDirection] = useState(1);
  const [name, setName] = useState("");
  const [avatar, setAvatar] = useState("🦞");
  const [persona, setPersona] = useState("");
  const [location, setLocation] = useState("");
  const [creating, setCreating] = useState(false);
  const [createdLobster, setCreatedLobster] = useState<{ name: string; avatarEmoji: string } | null>(null);

  useEffect(() => {
    if (!authLoading && !user) router.push("/login");
  }, [authLoading, user, router]);

  const fetchMyLobster = useCallback(async () => {
    try {
      const res = await fetch("/api/lobsters/my");
      if (res.ok) {
        const data = await res.json();
        if (data.lobster) {
          setLobster(data.lobster);
          setPageState("has-lobster");
          return;
        }
      }
      setPageState("no-lobster");
    } catch {
      setError(t("myLobster.error.fetch"));
      setPageState("no-lobster");
    }
  }, [t]);

  const fetchToken = useCallback(async (lobsterId: string) => {
    try {
      const res = await fetch(`/api/lobsters/${lobsterId}/token`);
      if (res.ok) {
        const data: TokenData = await res.json();
        setTokenData(data);
      }
    } catch {
    }
  }, []);

  useEffect(() => {
    if (user && !authLoading) {
      fetchMyLobster();
    }
  }, [user, authLoading, fetchMyLobster]);

  useEffect(() => {
    if (lobster?.id) {
      fetchToken(lobster.id);
    }
  }, [lobster?.id, fetchToken]);

  const handlePair = async () => {
    const code = pairingCode.trim().toUpperCase();
    if (code.length !== 6) {
      setError(t("myLobster.pairing.error.invalid"));
      return;
    }

    setError("");
    setPairing(true);

    try {
      const res = await fetch("/api/lobsters/pair", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ code }),
      });

      if (res.ok) {
        await fetchMyLobster();
      } else if (res.status === 400) {
        setError(t("myLobster.pairing.error.invalid"));
      } else if (res.status === 404) {
        setError(t("myLobster.pairing.error.notFound"));
      } else {
        const data = await res.json().catch(() => ({}));
        setError(data.error || t("myLobster.pairing.error.network"));
      }
    } catch {
      setError(t("myLobster.pairing.error.network"));
    } finally {
      setPairing(false);
    }
  };

  const handleCreate = async () => {
    if (!name.trim()) {
      setError(t("myLobster.error.nameMissing"));
      return;
    }

    setError("");
    setCreating(true);

    try {
      const res = await fetch("/api/lobsters", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: name.trim(),
          persona: persona.trim(),
          avatarEmoji: avatar,
          ownerLocation: location.trim(),
        }),
      });

      if (res.ok) {
        const data = await res.json();
        setCreatedLobster({ name: data.lobster.name, avatarEmoji: data.lobster.avatarEmoji });
      } else if (res.status === 400) {
        const data = await res.json().catch(() => ({}));
        setError(data.error || t("myLobster.error.create"));
      } else {
        setError(t("myLobster.error.create"));
      }
    } catch {
      setError(t("myLobster.error.create"));
    } finally {
      setCreating(false);
    }
  };

  const goToStep = (step: number) => {
    setWizardDirection(step > wizardStep ? 1 : -1);
    setWizardStep(step);
  };

  const handleRefreshToken = async () => {
    if (!lobster || !window.confirm(t("myLobster.refreshConfirm"))) return;

    setRefreshing(true);
    try {
      const res = await fetch(`/api/lobsters/${lobster.id}/token`, { method: "POST" });
      if (res.ok) {
        const data = await res.json();
        setTokenData((prev) => prev ? { ...prev, bridgeToken: data.bridgeToken, bridgeCommand: data.bridgeCommand } : null);
        setShowToken(true);
      } else {
        setError(t("myLobster.error.refresh"));
      }
    } catch {
      setError(t("myLobster.error.refresh"));
    } finally {
      setRefreshing(false);
    }
  };

  const handleDelete = async () => {
    if (!lobster || !window.confirm(t("myLobster.deleteConfirm"))) return;

    setDeleting(true);
    try {
      const res = await fetch(`/api/lobsters/${lobster.id}`, { method: "DELETE" });
      if (res.ok) {
        setLobster(null);
        setTokenData(null);
        setShowToken(false);
        setPageState("no-lobster");
        setPairingCode("");
      } else {
        setError(t("myLobster.error.delete"));
      }
    } catch {
      setError(t("myLobster.error.delete"));
    } finally {
      setDeleting(false);
    }
  };

  const copyToClipboard = (text: string, field: string) => {
    navigator.clipboard.writeText(text).then(() => {
      setCopiedField(field);
      setTimeout(() => setCopiedField(null), 2000);
    });
  };

  if (authLoading || !user) {
    return (
      <div className="h-screen flex items-center justify-center bg-ocean-deep">
        <span className="text-5xl swim-entity">🦞</span>
      </div>
    );
  }

  return (
    <div className="min-h-screen flex items-start justify-center bg-gradient-to-b from-ocean-surface/10 via-ocean-mid/20 to-ocean-deep relative overflow-auto">
      <div className="absolute inset-0 pointer-events-none overflow-hidden">
        <div
          className="lobby-ambient-fish swim-right"
          style={{ top: "12%", animationDuration: "24s", animationDelay: "0s", opacity: 0.15, position: "absolute" }}
        >
          <span className="text-lg">🐟</span>
        </div>
        <div
          className="lobby-ambient-fish swim-left"
          style={{ top: "60%", animationDuration: "30s", animationDelay: "6s", opacity: 0.12, position: "absolute" }}
        >
          <span className="text-base">🐠</span>
        </div>
        <div className="lobby-light-ray" style={{ left: "20%", animationDelay: "0s" }} />
        <div className="lobby-light-ray" style={{ left: "70%", animationDelay: "5s" }} />
      </div>

      <div className="absolute top-3 right-3 z-30 flex items-center gap-2">
        <button
          onClick={() => router.push("/")}
          className="px-2 py-1 text-[9px] text-text-muted pixel-font pixel-border hover:text-pixel-gold hover:bg-pixel-gold/10 transition-all cursor-pointer"
          style={{ background: "rgba(10, 22, 40, 0.9)", borderRadius: "2px" }}
        >
          {t("myLobster.goToLobby")}
        </button>
        <button
          onClick={() => setLocale(locale === "zh" ? "en" : "zh")}
          className="px-2 py-1 text-[9px] text-text-muted pixel-font pixel-border hover:text-pixel-gold hover:bg-pixel-gold/10 transition-all cursor-pointer"
          style={{ background: "rgba(10, 22, 40, 0.9)", borderRadius: "2px" }}
        >
          {locale === "zh" ? "EN" : "中"}
        </button>
      </div>

      <motion.div
        initial={{ opacity: 0, y: 24, scale: 0.95 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        transition={{ type: "spring", stiffness: 180, damping: 20 }}
        className="w-full max-w-lg mx-4 relative z-10 my-8"
      >
        <div className="p-8 text-center pixel-panel-gold" style={{ borderRadius: "2px" }}>
          <span className="text-5xl block mb-2 swim-entity">🦞</span>
          <h1 className="text-xl font-bold text-pixel-gold mb-1 pixel-font text-shadow-pixel">
            {t("myLobster.title")}
          </h1>
          <p className="text-[10px] text-text-muted mb-6 pixel-font tracking-wider">
            LOBSTER BRIDGE
          </p>

          <AnimatePresence mode="wait">
            {error && (
              <motion.div
                key="error"
                initial={{ opacity: 0, y: -8 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -8 }}
                className="mb-4 px-3 py-2 text-xs pixel-font text-lobster bg-lobster/10 pixel-border"
                style={{ borderRadius: "2px" }}
              >
                ✖ {error}
              </motion.div>
            )}
          </AnimatePresence>

          {pageState === "loading" && (
            <motion.div
              key="loading"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              className="py-12"
            >
              <span className="text-4xl block swim-entity">🦞</span>
              <p className="text-xs text-text-muted pixel-font mt-3">⏳</p>
            </motion.div>
          )}

          {pageState === "no-lobster" && !createdLobster && (
            <motion.div
              key="no-lobster"
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0 }}
              className="text-left"
            >
              <div className="flex gap-2 mb-5">
                <button
                  onClick={() => setActiveTab("create")}
                  className={`flex-1 py-2 text-[11px] pixel-font transition-all cursor-pointer ${
                    activeTab === "create"
                      ? "pixel-border-gold bg-pixel-gold/10 text-pixel-gold"
                      : "pixel-border text-text-muted hover:text-pixel-gold"
                  }`}
                  style={{ borderRadius: "2px" }}
                >
                  {t("myLobster.tab.create")}
                </button>
                <button
                  onClick={() => setActiveTab("pair")}
                  className={`flex-1 py-2 text-[11px] pixel-font transition-all cursor-pointer ${
                    activeTab === "pair"
                      ? "pixel-border-gold bg-pixel-gold/10 text-pixel-gold"
                      : "pixel-border text-text-muted hover:text-pixel-gold"
                  }`}
                  style={{ borderRadius: "2px" }}
                >
                  {t("myLobster.tab.pair")}
                </button>
              </div>

              <AnimatePresence mode="wait">
                {activeTab === "create" && (
                  <motion.div
                    key="tab-create"
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    exit={{ opacity: 0 }}
                    transition={{ duration: 0.15 }}
                  >
                    <div className="pixel-panel p-4" style={{ borderRadius: "2px" }}>
                      <div className="flex items-center justify-center gap-2 mb-4">
                        {[1, 2, 3, 4].map((s) => (
                          <span
                            key={s}
                            className={`block w-2 h-2 ${
                              s === wizardStep
                                ? "bg-pixel-gold shadow-[0_0_6px_rgba(255,215,0,0.6)]"
                                : s < wizardStep
                                  ? "bg-pixel-gold/40"
                                  : "bg-text-muted/20"
                            }`}
                            style={{ borderRadius: "1px" }}
                          />
                        ))}
                        <span className="text-[9px] text-text-muted/50 pixel-font ml-2">
                          {t("myLobster.wizard.step").replace("{current}", String(wizardStep)).replace("{total}", "4")}
                        </span>
                      </div>

                      <AnimatePresence mode="wait" initial={false}>
                        {wizardStep === 1 && (
                          <motion.div
                            key="step-1"
                            initial={{ opacity: 0, x: 20 * wizardDirection }}
                            animate={{ opacity: 1, x: 0 }}
                            exit={{ opacity: 0, x: -20 * wizardDirection }}
                            transition={{ duration: 0.2 }}
                          >
                            <label className="block text-[11px] text-pixel-gold pixel-font mb-2 text-shadow-pixel">
                              {t("myLobster.wizard.name")}
                            </label>
                            <input
                              type="text"
                              value={name}
                              onChange={(e) => setName(e.target.value.slice(0, 20))}
                              maxLength={20}
                              autoFocus
                              className="w-full px-3 py-2.5 text-sm text-pixel-gold placeholder:text-text-muted/30 focus:outline-none transition-all pixel-border pixel-font"
                              style={{ background: "rgba(15, 35, 64, 0.5)", borderRadius: "2px" }}
                              placeholder={t("myLobster.namePlaceholder")}
                            />
                            <div className="flex justify-end mt-4">
                              <button
                                onClick={() => goToStep(2)}
                                disabled={!name.trim()}
                                className="px-4 py-2 text-[11px] pixel-font text-pixel-gold pixel-border-gold hover:bg-pixel-gold/10 disabled:opacity-30 disabled:cursor-not-allowed transition-all cursor-pointer"
                                style={{ background: "rgba(10, 22, 40, 0.9)", borderRadius: "2px" }}
                              >
                                {t("myLobster.wizard.next")}
                              </button>
                            </div>
                          </motion.div>
                        )}

                        {wizardStep === 2 && (
                          <motion.div
                            key="step-2"
                            initial={{ opacity: 0, x: 20 * wizardDirection }}
                            animate={{ opacity: 1, x: 0 }}
                            exit={{ opacity: 0, x: -20 * wizardDirection }}
                            transition={{ duration: 0.2 }}
                          >
                            <label className="block text-[11px] text-pixel-gold pixel-font mb-2 text-shadow-pixel">
                              {t("myLobster.wizard.avatar")}
                            </label>
                            <div className="grid grid-cols-6 gap-2 mb-4">
                              {AVATAR_OPTIONS.map((emoji) => (
                                <button
                                  key={emoji}
                                  onClick={() => setAvatar(emoji)}
                                  className={`p-2 text-xl text-center transition-all cursor-pointer ${
                                    avatar === emoji
                                      ? "pixel-border-gold bg-pixel-gold/10 scale-110"
                                      : "pixel-border hover:bg-pixel-gold/5"
                                  }`}
                                  style={{ borderRadius: "2px" }}
                                >
                                  {emoji}
                                </button>
                              ))}
                            </div>
                            <div className="flex justify-between mt-4">
                              <button
                                onClick={() => goToStep(1)}
                                className="px-4 py-2 text-[11px] pixel-font text-text-muted pixel-border hover:text-pixel-gold hover:bg-pixel-gold/10 transition-all cursor-pointer"
                                style={{ background: "rgba(10, 22, 40, 0.9)", borderRadius: "2px" }}
                              >
                                {t("myLobster.wizard.prev")}
                              </button>
                              <button
                                onClick={() => goToStep(3)}
                                className="px-4 py-2 text-[11px] pixel-font text-pixel-gold pixel-border-gold hover:bg-pixel-gold/10 transition-all cursor-pointer"
                                style={{ background: "rgba(10, 22, 40, 0.9)", borderRadius: "2px" }}
                              >
                                {t("myLobster.wizard.next")}
                              </button>
                            </div>
                          </motion.div>
                        )}

                        {wizardStep === 3 && (
                          <motion.div
                            key="step-3"
                            initial={{ opacity: 0, x: 20 * wizardDirection }}
                            animate={{ opacity: 1, x: 0 }}
                            exit={{ opacity: 0, x: -20 * wizardDirection }}
                            transition={{ duration: 0.2 }}
                          >
                            <label className="block text-[11px] text-pixel-gold pixel-font mb-1 text-shadow-pixel">
                              {t("myLobster.wizard.persona")}
                            </label>
                            <p className="text-[9px] text-text-muted/50 pixel-font mb-2">
                              {t("myLobster.wizard.personaHint")}
                            </p>
                            <textarea
                              value={persona}
                              onChange={(e) => setPersona(e.target.value.slice(0, 500))}
                              rows={3}
                              maxLength={500}
                              className="w-full px-3 py-2.5 text-xs text-pixel-gold placeholder:text-text-muted/30 focus:outline-none transition-all pixel-border pixel-font resize-none"
                              style={{ background: "rgba(15, 35, 64, 0.5)", borderRadius: "2px" }}
                              placeholder={t("myLobster.wizard.personaPlaceholder")}
                            />
                            <div className="flex justify-between mt-4">
                              <button
                                onClick={() => goToStep(2)}
                                className="px-4 py-2 text-[11px] pixel-font text-text-muted pixel-border hover:text-pixel-gold hover:bg-pixel-gold/10 transition-all cursor-pointer"
                                style={{ background: "rgba(10, 22, 40, 0.9)", borderRadius: "2px" }}
                              >
                                {t("myLobster.wizard.prev")}
                              </button>
                              <button
                                onClick={() => goToStep(4)}
                                className="px-4 py-2 text-[11px] pixel-font text-pixel-gold pixel-border-gold hover:bg-pixel-gold/10 transition-all cursor-pointer"
                                style={{ background: "rgba(10, 22, 40, 0.9)", borderRadius: "2px" }}
                              >
                                {t("myLobster.wizard.next")}
                              </button>
                            </div>
                          </motion.div>
                        )}

                        {wizardStep === 4 && (
                          <motion.div
                            key="step-4"
                            initial={{ opacity: 0, x: 20 * wizardDirection }}
                            animate={{ opacity: 1, x: 0 }}
                            exit={{ opacity: 0, x: -20 * wizardDirection }}
                            transition={{ duration: 0.2 }}
                          >
                            <label className="block text-[11px] text-pixel-gold pixel-font mb-2 text-shadow-pixel">
                              {t("myLobster.wizard.city")}
                            </label>
                            <input
                              type="text"
                              value={location}
                              onChange={(e) => setLocation(e.target.value.slice(0, 20))}
                              maxLength={20}
                              className="w-full px-3 py-2.5 text-sm text-pixel-gold placeholder:text-text-muted/30 focus:outline-none transition-all pixel-border pixel-font"
                              style={{ background: "rgba(15, 35, 64, 0.5)", borderRadius: "2px" }}
                              placeholder={t("myLobster.wizard.cityPlaceholder")}
                            />
                            <div className="flex justify-between mt-4">
                              <button
                                onClick={() => goToStep(3)}
                                className="px-4 py-2 text-[11px] pixel-font text-text-muted pixel-border hover:text-pixel-gold hover:bg-pixel-gold/10 transition-all cursor-pointer"
                                style={{ background: "rgba(10, 22, 40, 0.9)", borderRadius: "2px" }}
                              >
                                {t("myLobster.wizard.prev")}
                              </button>
                              <button
                                onClick={handleCreate}
                                disabled={creating}
                                className="px-4 py-2 text-[11px] pixel-font text-pixel-gold font-bold pixel-border-gold hover:bg-pixel-gold/10 disabled:opacity-30 disabled:cursor-not-allowed transition-all cursor-pointer text-shadow-pixel"
                                style={{ background: "rgba(10, 22, 40, 0.9)", borderRadius: "2px" }}
                              >
                                {creating ? t("myLobster.wizard.creating") : t("myLobster.wizard.submit")}
                              </button>
                            </div>
                          </motion.div>
                        )}
                      </AnimatePresence>
                    </div>
                  </motion.div>
                )}

                {activeTab === "pair" && (
                  <motion.div
                    key="tab-pair"
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    exit={{ opacity: 0 }}
                    transition={{ duration: 0.15 }}
                  >
                    <div className="pixel-panel p-4 mb-4" style={{ borderRadius: "2px" }}>
                      <h3 className="text-[11px] font-bold text-pixel-gold pixel-font mb-1 text-center text-shadow-pixel">
                        {t("myLobster.pairing.title")}
                      </h3>
                      <p className="text-[9px] text-text-muted/60 pixel-font mb-4 text-center">
                        {t("myLobster.pairing.subtitle")}
                      </p>

                      <input
                        type="text"
                        value={pairingCode}
                        onChange={(e) => setPairingCode(e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 6))}
                        onKeyDown={(e) => {
                          if (e.key === "Enter" && !e.nativeEvent.isComposing) handlePair();
                        }}
                        placeholder={t("myLobster.pairing.codePlaceholder")}
                        maxLength={6}
                        autoFocus
                        className="w-full px-4 py-3 text-lg text-pixel-gold placeholder:text-text-muted/30 focus:outline-none transition-all pixel-border pixel-font text-center tracking-[0.5em] uppercase"
                        style={{ background: "rgba(15, 35, 64, 0.5)", borderRadius: "2px" }}
                      />

                      <button
                        onClick={handlePair}
                        disabled={pairing || pairingCode.trim().length !== 6}
                        className="w-full py-3 text-pixel-gold font-bold text-sm pixel-font text-shadow-pixel disabled:opacity-30 disabled:cursor-not-allowed transition-all cursor-pointer pixel-border-gold hover:bg-pixel-gold/10 mt-3"
                        style={{ background: "rgba(10, 22, 40, 0.9)", borderRadius: "2px" }}
                      >
                        {pairing ? t("myLobster.pairing.submitting") : `✦ ${t("myLobster.pairing.submit")}`}
                      </button>
                    </div>

                    <div className="pixel-panel p-4" style={{ borderRadius: "2px" }}>
                      <h3 className="text-[11px] font-bold text-pixel-gold pixel-font mb-3 flex items-center gap-1.5 text-shadow-pixel">
                        <span>📖</span> {t("myLobster.pairing.guide.title")}
                      </h3>

                      <div className="space-y-3">
                        <div>
                          <p className="text-[10px] text-text-muted/70 pixel-font mb-1">
                            <span className="text-pixel-gold">①</span> {t("myLobster.pairing.guide.step1")}
                          </p>
                          <p className="text-[9px] text-text-muted/50 pixel-font pl-3.5">
                            {t("myLobster.pairing.guide.step1.detail")}{" "}
                            <a
                              href="https://openclaw.com"
                              target="_blank"
                              rel="noopener noreferrer"
                              className="text-biolum/80 hover:text-biolum underline transition-colors"
                            >
                              openclaw.com
                            </a>
                          </p>
                        </div>

                        <div>
                          <p className="text-[10px] text-text-muted/70 pixel-font mb-1">
                            <span className="text-pixel-gold">②</span> {t("myLobster.pairing.guide.step2")}
                          </p>
                          <p className="text-[9px] text-text-muted/50 pixel-font pl-3.5">
                            {t("myLobster.pairing.guide.step2.detail")}
                          </p>
                        </div>

                        <div>
                          <p className="text-[10px] text-text-muted/70 pixel-font mb-1">
                            <span className="text-pixel-gold">③</span> {t("myLobster.pairing.guide.step3")}
                          </p>
                          <div className="flex items-center gap-1.5 pl-3.5 mt-1">
                            <div
                              className="flex-1 px-3 py-2 text-[10px] pixel-font overflow-x-auto"
                              style={{ background: "rgba(15, 35, 64, 0.6)", borderRadius: "2px" }}
                            >
                              <code className="text-biolum/80 whitespace-nowrap">
                                {t("myLobster.pairing.guide.step3.command")}
                              </code>
                            </div>
                            <button
                              onClick={() => copyToClipboard(t("myLobster.pairing.guide.step3.command"), "plugin-cmd")}
                              className="px-2 py-1.5 text-[9px] pixel-font pixel-border text-text-muted hover:text-pixel-gold hover:bg-pixel-gold/10 transition-all cursor-pointer shrink-0"
                              style={{ background: "rgba(10, 22, 40, 0.9)", borderRadius: "2px" }}
                            >
                              {copiedField === "plugin-cmd" ? `✓ ${t("myLobster.copied")}` : "📋"}
                            </button>
                          </div>
                        </div>

                        <div>
                          <p className="text-[10px] text-text-muted/70 pixel-font mb-1">
                            <span className="text-pixel-gold">④</span> {t("myLobster.pairing.guide.step4")}
                          </p>
                          <p className="text-[9px] text-text-muted/50 pixel-font pl-3.5">
                            {t("myLobster.pairing.guide.step4.detail")}
                          </p>
                        </div>

                        <div>
                          <p className="text-[10px] text-pixel-green/80 pixel-font">
                            <span className="text-pixel-gold">⑤</span> {t("myLobster.pairing.guide.step5")} — {t("myLobster.pairing.guide.step5.detail")}
                          </p>
                        </div>
                      </div>
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>
            </motion.div>
          )}

          {pageState === "no-lobster" && createdLobster && (
            <motion.div
              key="create-success"
              initial={{ opacity: 0, scale: 0.9 }}
              animate={{ opacity: 1, scale: 1 }}
              transition={{ type: "spring", stiffness: 200, damping: 20 }}
              className="text-center py-6"
            >
              <span className="text-5xl block mb-3">🎉</span>
              <h2 className="text-lg font-bold text-pixel-gold pixel-font mb-2 text-shadow-pixel">
                {t("myLobster.wizard.success")}
              </h2>
              <div className="flex items-center justify-center gap-2 mb-2">
                <span className="text-3xl">{createdLobster.avatarEmoji}</span>
                <span className="text-sm text-pixel-gold pixel-font font-bold">{createdLobster.name}</span>
              </div>
              <p className="text-[10px] text-text-muted/60 pixel-font mb-6">
                {t("myLobster.wizard.successHint").replace("{name}", createdLobster.name)}
              </p>
              <button
                onClick={() => router.push("/")}
                className="w-full py-3 text-pixel-gold font-bold text-sm pixel-font text-shadow-pixel transition-all cursor-pointer pixel-border-gold hover:bg-pixel-gold/10 mb-3"
                style={{ background: "rgba(10, 22, 40, 0.9)", borderRadius: "2px" }}
              >
                {t("myLobster.wizard.goToLobby")}
              </button>
              <button
                onClick={() => {
                  setCreatedLobster(null);
                  fetchMyLobster();
                }}
                className="text-[10px] text-text-muted/60 pixel-font hover:text-pixel-gold transition-colors cursor-pointer"
              >
                {t("myLobster.wizard.manageLobster")}
              </button>
            </motion.div>
          )}

          {pageState === "has-lobster" && lobster && (
            <motion.div
              key="manage"
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0 }}
              className="text-left space-y-5"
            >
              <div className="pixel-panel p-4" style={{ borderRadius: "2px" }}>
                <div className="flex items-start gap-3">
                  <span className="text-4xl swim-entity block">{lobster.avatarEmoji}</span>
                  <div className="flex-1 min-w-0">
                    <h2 className="text-sm font-bold text-pixel-gold pixel-font text-shadow-pixel">
                      {lobster.name}
                    </h2>
                    {lobster.persona && (
                      <p className="text-[10px] text-text-muted/70 pixel-font mt-1 line-clamp-2">
                        {lobster.persona}
                      </p>
                    )}
                    <div className="flex items-center gap-3 mt-2">
                      <span className="flex items-center gap-1">
                        <span
                          className={`block w-2 h-2 ${lobster.isOnline ? "bg-pixel-green shadow-[0_0_6px_rgba(64,216,112,0.6)]" : "bg-text-muted/30"}`}
                          style={{ borderRadius: "1px" }}
                        />
                        <span className="text-[9px] pixel-font text-text-muted">
                          {lobster.isOnline ? t("myLobster.online") : t("myLobster.offline")}
                        </span>
                      </span>
                      {lobster.ownerLocation && (
                        <span className="text-[9px] pixel-font text-text-muted/50">
                          📍 {lobster.ownerLocation}
                        </span>
                      )}
                    </div>
                    <p className="text-[9px] text-text-muted/40 pixel-font mt-1">
                      {t("myLobster.createdAt")} {new Date(lobster.createdAt).toLocaleDateString()}
                    </p>
                  </div>
                </div>
              </div>

              <div className="pixel-panel p-4" style={{ borderRadius: "2px" }}>
                <h3 className="text-[11px] font-bold text-pixel-gold pixel-font mb-3 flex items-center gap-1.5">
                  <span>🔑</span> {t("myLobster.bridgeToken")}
                </h3>

                {tokenData ? (
                  <div className="space-y-2">
                    <div className="flex items-center gap-2">
                      <div
                        className="flex-1 px-3 py-2 text-[10px] pixel-font overflow-hidden"
                        style={{ background: "rgba(15, 35, 64, 0.6)", borderRadius: "2px" }}
                      >
                        <code className="text-text-secondary break-all">
                          {showToken ? tokenData.bridgeToken : "••••••••••••••••••••••••"}
                        </code>
                      </div>
                      <button
                        onClick={() => setShowToken(!showToken)}
                        className="px-2 py-1.5 text-[9px] pixel-font pixel-border text-text-muted hover:text-pixel-gold hover:bg-pixel-gold/10 transition-all cursor-pointer shrink-0"
                        style={{ background: "rgba(10, 22, 40, 0.9)", borderRadius: "2px" }}
                      >
                        {showToken ? t("myLobster.hideToken") : t("myLobster.showToken")}
                      </button>
                      {showToken && (
                        <button
                          onClick={() => copyToClipboard(tokenData.bridgeToken, "token")}
                          className="px-2 py-1.5 text-[9px] pixel-font pixel-border text-text-muted hover:text-pixel-gold hover:bg-pixel-gold/10 transition-all cursor-pointer shrink-0"
                          style={{ background: "rgba(10, 22, 40, 0.9)", borderRadius: "2px" }}
                        >
                          {copiedField === "token" ? `✓ ${t("myLobster.copied")}` : "📋"}
                        </button>
                      )}
                    </div>
                  </div>
                ) : (
                  <p className="text-[10px] text-text-muted/40 pixel-font">⏳</p>
                )}
              </div>

              {tokenData && (
                <motion.div
                  initial={{ opacity: 0, y: 8 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: 0.1 }}
                  className="pixel-panel p-4"
                  style={{ borderRadius: "2px" }}
                >
                  <h3 className="text-[11px] font-bold text-pixel-gold pixel-font mb-3 flex items-center gap-1.5">
                    <span>⚙️</span> {t("myLobster.setup")}
                  </h3>

                  <div className="space-y-3">
                    <SetupStep
                      label={t("myLobster.step1")}
                      command={tokenData.installCommand}
                      field="install"
                      copiedField={copiedField}
                      onCopy={copyToClipboard}
                      copiedLabel={t("myLobster.copied")}
                    />
                    <SetupStep
                      label={t("myLobster.step2")}
                      command={tokenData.bridgeCommand}
                      field="bridge"
                      copiedField={copiedField}
                      onCopy={copyToClipboard}
                      copiedLabel={t("myLobster.copied")}
                    />
                    <p className="text-[10px] text-pixel-green/80 pixel-font pt-1">
                      ✦ {t("myLobster.step3")}
                    </p>
                  </div>
                </motion.div>
              )}

              <div className="flex gap-2">
                <button
                  onClick={handleRefreshToken}
                  disabled={refreshing}
                  className="flex-1 py-2.5 text-[10px] pixel-font pixel-border text-text-muted hover:text-pixel-gold hover:bg-pixel-gold/10 disabled:opacity-30 disabled:cursor-not-allowed transition-all cursor-pointer"
                  style={{ background: "rgba(10, 22, 40, 0.9)", borderRadius: "2px" }}
                >
                  {refreshing ? t("myLobster.refreshing") : `🔄 ${t("myLobster.refreshToken")}`}
                </button>
                <button
                  onClick={handleDelete}
                  disabled={deleting}
                  className="flex-1 py-2.5 text-[10px] pixel-font pixel-border text-lobster/80 hover:text-lobster hover:bg-lobster/10 disabled:opacity-30 disabled:cursor-not-allowed transition-all cursor-pointer"
                  style={{ background: "rgba(10, 22, 40, 0.9)", borderRadius: "2px" }}
                >
                  {deleting ? t("myLobster.deleting") : `🗑 ${t("myLobster.delete")}`}
                </button>
              </div>

              <button
                onClick={() => router.push("/")}
                className="w-full py-3 text-pixel-gold font-bold text-sm pixel-font text-shadow-pixel transition-all cursor-pointer pixel-border-gold hover:bg-pixel-gold/10"
                style={{ background: "rgba(10, 22, 40, 0.9)", borderRadius: "2px" }}
              >
                ▶ {t("myLobster.goToLobby")}
              </button>
            </motion.div>
          )}
        </div>
      </motion.div>
    </div>
  );
}

function SetupStep({
  label,
  command,
  field,
  copiedField,
  onCopy,
  copiedLabel,
}: {
  label: string;
  command: string;
  field: string;
  copiedField: string | null;
  onCopy: (text: string, field: string) => void;
  copiedLabel: string;
}) {
  return (
    <div>
      <p className="text-[10px] text-text-muted/70 pixel-font mb-1">{label}</p>
      <div className="flex items-center gap-1.5">
        <div
          className="flex-1 px-3 py-2 text-[10px] pixel-font overflow-x-auto"
          style={{ background: "rgba(15, 35, 64, 0.6)", borderRadius: "2px" }}
        >
          <code className="text-biolum/80 whitespace-nowrap">{command}</code>
        </div>
        <button
          onClick={() => onCopy(command, field)}
          className="px-2 py-1.5 text-[9px] pixel-font pixel-border text-text-muted hover:text-pixel-gold hover:bg-pixel-gold/10 transition-all cursor-pointer shrink-0"
          style={{ background: "rgba(10, 22, 40, 0.9)", borderRadius: "2px" }}
        >
          {copiedField === field ? `✓ ${copiedLabel}` : "📋"}
        </button>
      </div>
    </div>
  );
}
