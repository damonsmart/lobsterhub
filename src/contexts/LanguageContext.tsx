"use client";

import React, {
  createContext,
  useContext,
  useState,
  useCallback,
  useEffect,
} from "react";
import { type Locale, translations, knownMessages } from "@/lib/i18n";

const STORAGE_KEY = "lobsterhub-locale";

function detectLocale(): Locale {
  if (typeof window === "undefined") return "zh";
  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    if (saved === "zh" || saved === "en") return saved;
  } catch {}
  return navigator.language.startsWith("zh") ? "zh" : "en";
}

function interpolate(
  template: string,
  params?: Record<string, string | number>,
): string {
  if (!params) return template;
  return template.replace(/\{(\w+)\}/g, (_, key) => {
    const val = params[key];
    return val !== undefined ? String(val) : `{${key}}`;
  });
}

interface LanguageContextValue {
  locale: Locale;
  setLocale: (l: Locale) => void;
  t: (
    key: string,
    params?: Record<string, string | number>,
    fallback?: string,
  ) => string;
  tMsg: (text: string) => string;
}

const LanguageContext = createContext<LanguageContextValue>({
  locale: "zh",
  setLocale: () => {},
  t: (key) => key,
  tMsg: (text) => text,
});

export function LanguageProvider({ children }: { children: React.ReactNode }) {
  const [locale, setLocaleState] = useState<Locale>(detectLocale);

  const setLocale = useCallback((l: Locale) => {
    setLocaleState(l);
    try {
      localStorage.setItem(STORAGE_KEY, l);
    } catch {}
  }, []);

  useEffect(() => {
    document.documentElement.lang = locale === "zh" ? "zh-CN" : "en";
  }, [locale]);

  const t = useCallback(
    (
      key: string,
      params?: Record<string, string | number>,
      fallback?: string,
    ): string => {
      const value = translations[locale][key];
      if (value !== undefined) return interpolate(value, params);
      const enValue = translations.en[key];
      if (enValue !== undefined) return interpolate(enValue, params);
      return fallback ?? key;
    },
    [locale],
  );

  const tMsg = useCallback(
    (text: string): string => {
      if (locale === "zh") return text;
      return knownMessages[text] ?? text;
    },
    [locale],
  );

  return (
    <LanguageContext.Provider value={{ locale, setLocale, t, tMsg }}>
      {children}
    </LanguageContext.Provider>
  );
}

export function useLanguage() {
  return useContext(LanguageContext);
}
