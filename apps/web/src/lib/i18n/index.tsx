"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import en from "./en";
import tr from "./tr";

export type Locale = "en" | "tr";
const DICTIONARIES = { en, tr } satisfies Record<Locale, typeof en>;
const LOCALE_KEY = "muhasebe.locale";

type DotPaths<T, Prefix extends string = ""> = T extends string
  ? Prefix
  : { [K in keyof T & string]: DotPaths<T[K], `${Prefix}${Prefix extends "" ? "" : "."}${K}`> }[keyof T & string];

export type TranslationKey = DotPaths<typeof en>;

interface LanguageContextValue {
  locale: Locale;
  setLocale: (locale: Locale) => void;
  t: (key: TranslationKey, vars?: Record<string, string>) => string;
}

const LanguageContext = createContext<LanguageContextValue | null>(null);

function resolve(dict: unknown, path: string): string | undefined {
  let node: unknown = dict;
  for (const part of path.split(".")) {
    if (typeof node !== "object" || node === null) return undefined;
    node = (node as Record<string, unknown>)[part];
  }
  return typeof node === "string" ? node : undefined;
}

export function LanguageProvider({ children }: { children: ReactNode }) {
  const [locale, setLocaleState] = useState<Locale>("tr");

  useEffect(() => {
    const stored = window.localStorage.getItem(LOCALE_KEY);
    if (stored === "en" || stored === "tr") setLocaleState(stored);
  }, []);

  // Keep <html lang> in sync with the active locale. This isn't just
  // metadata: CSS `text-transform: uppercase` follows the document's
  // language for casing rules, and Turkish's dotted/dotless I pairing
  // (i/İ vs ı/I) turns English words like "Debit" into "DEBİT" if the
  // lang attribute is left on "tr" after switching to English.
  useEffect(() => {
    document.documentElement.lang = locale;
  }, [locale]);

  const setLocale = useCallback((next: Locale) => {
    setLocaleState(next);
    window.localStorage.setItem(LOCALE_KEY, next);
  }, []);

  const t = useCallback(
    (key: TranslationKey, vars?: Record<string, string>) => {
      const template = resolve(DICTIONARIES[locale], key) ?? resolve(DICTIONARIES.en, key) ?? key;
      if (!vars) return template;
      return Object.entries(vars).reduce((acc, [k, v]) => acc.replaceAll(`{{${k}}}`, v), template);
    },
    [locale],
  );

  const value = useMemo(() => ({ locale, setLocale, t }), [locale, setLocale, t]);

  return <LanguageContext.Provider value={value}>{children}</LanguageContext.Provider>;
}

export function useLanguage() {
  const ctx = useContext(LanguageContext);
  if (!ctx) throw new Error("useLanguage must be used within LanguageProvider");
  return ctx;
}

export function useT() {
  return useLanguage().t;
}
