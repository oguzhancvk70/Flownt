"use client";

import { useLanguage } from "@/lib/i18n";

export function LanguageToggle() {
  const { locale, setLocale } = useLanguage();

  return (
    <div className="select-inline">
      <button
        type="button"
        className={`btn btn-ghost ${locale === "tr" ? "active" : ""}`}
        onClick={() => setLocale("tr")}
      >
        TR
      </button>
      <button
        type="button"
        className={`btn btn-ghost ${locale === "en" ? "active" : ""}`}
        onClick={() => setLocale("en")}
      >
        EN
      </button>
    </div>
  );
}
