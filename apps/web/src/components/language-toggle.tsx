"use client";

import { useLanguage } from "@/lib/i18n";

export function LanguageToggle() {
  const { locale, setLocale } = useLanguage();

  return (
    <div className="select-inline">
      <button
        type="button"
        className={`btn btn-ghost ${locale === "tr" ? "active" : ""}`}
        style={locale === "tr" ? { background: "var(--color-neutral-bg)", color: "var(--color-text)" } : undefined}
        onClick={() => setLocale("tr")}
      >
        TR
      </button>
      <button
        type="button"
        className={`btn btn-ghost ${locale === "en" ? "active" : ""}`}
        style={locale === "en" ? { background: "var(--color-neutral-bg)", color: "var(--color-text)" } : undefined}
        onClick={() => setLocale("en")}
      >
        EN
      </button>
    </div>
  );
}
