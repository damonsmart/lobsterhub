"use client";

import { useEffect, useState, useRef, use } from "react";
import Link from "next/link";
import type { LobsterPublic, ChatMessage } from "@/lib/types";
import { useLanguage } from "@/contexts/LanguageContext";

export default function ChatPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = use(params);
  const { t } = useLanguage();
  const [lobster, setLobster] = useState<LobsterPublic | null>(null);
  const [notFound, setNotFound] = useState(false);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [input, setInput] = useState("");
  const [sending, setSending] = useState(false);
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    fetch(`/api/lobsters/${id}`)
      .then((res) => {
        if (!res.ok) throw new Error("not found");
        return res.json();
      })
      .then((data: { lobster: LobsterPublic }) => setLobster(data.lobster))
      .catch(() => setNotFound(true));
  }, [id]);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, sending]);

  async function handleSend() {
    const trimmed = input.trim();
    if (!trimmed || sending) return;

    const userMsg: ChatMessage = {
      role: "user",
      content: trimmed,
      timestamp: new Date().toISOString(),
    };

    setMessages((prev) => [...prev, userMsg]);
    setInput("");
    setSending(true);
    inputRef.current?.focus();

    try {
      const res = await fetch("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ lobsterId: id, message: trimmed }),
      });

       const data = await res.json() as { reply?: string; error?: string };

       if (!res.ok) {
         setMessages((prev) => [
           ...prev,
           {
             role: "assistant" as const,
             content: `⚠️ ${data.error || t("lobsterChat.communicationFailed")}`,
             timestamp: new Date().toISOString(),
           },
         ]);
       } else {
        setMessages((prev) => [
          ...prev,
          {
            role: "assistant" as const,
            content: data.reply || "",
            timestamp: new Date().toISOString(),
          },
        ]);
      }
     } catch {
       setMessages((prev) => [
         ...prev,
         {
           role: "assistant" as const,
           content: `⚠️ ${t("lobsterChat.networkError")}`,
           timestamp: new Date().toISOString(),
         },
       ]);
     } finally {
      setSending(false);
    }
  }

  if (notFound) {
    return (
      <div className="min-h-[calc(100vh-3.5rem)] flex flex-col items-center justify-center px-4">
        <div className="text-6xl mb-5 animate-float">🌊</div>
        <h1 className="text-2xl font-bold text-text-primary mb-2">
          {t("lobsterChat.notFound")}
        </h1>
        <p className="text-text-muted mb-8">{t("lobsterChat.notFoundDesc")}</p>
        <Link
          href="/"
          className="px-5 py-2.5 rounded-full bg-ocean-light/20 text-text-secondary hover:text-biolum hover:bg-biolum/10 border border-ocean-light/15 hover:border-biolum/20 transition-all"
        >
          ← {t("lobsterChat.backToLobby")}
        </Link>
      </div>
    );
  }

  if (!lobster) {
    return (
      <div className="min-h-[calc(100vh-3.5rem)] flex items-center justify-center">
        <div className="text-5xl animate-float">🦞</div>
      </div>
    );
  }

  return (
    <div className="flex flex-col h-[calc(100vh-3.5rem)]">
      <div className="shrink-0 border-b border-ocean-light/12 bg-ocean-dark/70 backdrop-blur-sm px-4 py-3">
        <div className="max-w-3xl mx-auto flex items-center gap-3">
          <Link
            href="/"
            className="text-text-muted hover:text-text-secondary transition-colors shrink-0 mr-1"
          >
            ←
          </Link>
          <span className="text-3xl shrink-0">{lobster.avatarEmoji}</span>
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-2">
              <h2 className="font-bold text-text-primary truncate">
                {lobster.name}
              </h2>
              <span
                className={`w-2 h-2 rounded-full shrink-0 ${
                  lobster.isOnline
                    ? "bg-green-400 shadow-[0_0_8px_rgba(74,222,128,0.5)]"
                    : "bg-text-muted/30"
                }`}
              />
            </div>
            <p className="text-xs text-text-muted truncate max-w-md">
              {lobster.persona}
            </p>
          </div>
          {lobster.tags.length > 0 && (
            <div className="hidden md:flex items-center gap-1.5 shrink-0">
              {lobster.tags.slice(0, 3).map((tag) => (
                <span
                  key={tag}
                  className="px-2 py-0.5 text-xs rounded-full bg-biolum/8 text-biolum/60"
                >
                  {tag}
                </span>
              ))}
            </div>
          )}
        </div>
      </div>

      <div className="flex-1 overflow-y-auto px-4 py-6">
        <div className="max-w-3xl mx-auto space-y-3">
           {messages.length === 0 && (
             <div className="text-center py-20">
               <div className="text-5xl mb-4 animate-float">
                 {lobster.avatarEmoji}
               </div>
               <p className="text-text-muted text-sm">
                 {t("lobsterChat.greeting", { name: lobster.name })}
               </p>
               <p className="text-text-muted/50 text-xs mt-1">
                 {lobster.ownerName} · {lobster.ownerLocation}
               </p>
             </div>
           )}

          {messages.map((msg, i) => (
            <div
              key={i}
              className={`flex gap-2.5 animate-card-appear ${
                msg.role === "user" ? "justify-end" : "justify-start"
              }`}
              style={{ animationDelay: "0ms" }}
            >
              {msg.role === "assistant" && (
                <span className="text-xl shrink-0 self-end mb-1">
                  {lobster.avatarEmoji}
                </span>
              )}
              <div
                className={`max-w-[78%] px-4 py-2.5 text-sm leading-relaxed whitespace-pre-wrap ${
                  msg.role === "user"
                    ? "bg-biolum/15 text-text-primary rounded-2xl rounded-br-lg border border-biolum/10"
                    : "bg-ocean-mid/50 text-text-primary rounded-2xl rounded-bl-lg border border-ocean-light/10"
                }`}
              >
                {msg.content}
              </div>
            </div>
          ))}

           {sending && (
             <div className="flex gap-2.5 animate-card-appear">
               <span className="text-xl shrink-0 self-end mb-1">
                 {lobster.avatarEmoji}
               </span>
               <div className="px-4 py-2.5 rounded-2xl rounded-bl-lg bg-ocean-mid/50 border border-ocean-light/10 text-sm text-text-muted">
                 🦞 {t("lobsterChat.thinking")}
               </div>
             </div>
           )}

          <div ref={messagesEndRef} />
        </div>
      </div>

      <div className="shrink-0 border-t border-ocean-light/12 bg-ocean-deep/90 backdrop-blur-xl px-4 py-3">
        <div className="max-w-3xl mx-auto flex gap-2.5">
           <input
             ref={inputRef}
             type="text"
             value={input}
             onChange={(e) => setInput(e.target.value)}
             onKeyDown={(e) => {
               if (e.key === "Enter" && !e.shiftKey) {
                 e.preventDefault();
                 handleSend();
               }
             }}
             disabled={sending}
             className="flex-1 px-4 py-2.5 rounded-xl bg-ocean-mid/30 border border-ocean-light/20 text-text-primary placeholder:text-text-muted/40 focus:outline-none focus:border-biolum/40 focus:ring-1 focus:ring-biolum/15 transition-all disabled:opacity-40"
             placeholder={t("lobsterChat.inputPlaceholder", { name: lobster.name })}
           />
           <button
             onClick={handleSend}
             disabled={sending || !input.trim()}
             className="px-5 py-2.5 rounded-xl bg-biolum/15 text-biolum font-medium border border-biolum/25 hover:bg-biolum/25 hover:border-biolum/40 disabled:opacity-25 disabled:hover:bg-biolum/15 transition-all duration-200"
           >
             {t("lobsterChat.send")}
           </button>
        </div>
      </div>
    </div>
  );
}
