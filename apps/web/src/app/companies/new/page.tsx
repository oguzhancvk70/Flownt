"use client";

import { CURRENCY_OPTIONS } from "@muhasebe/shared";
import { useRouter } from "next/navigation";
import { useEffect, useState, type FormEvent } from "react";
import { LanguageToggle } from "@/components/language-toggle";
import { Button, Card, ErrorText, Field, Input } from "@/components/ui";
import { api } from "@/lib/api";
import { useAuth } from "@/lib/auth-context";
import { useCompany } from "@/lib/company-context";
import { rawErrorMessage } from "@/lib/format-error";
import { useLanguage } from "@/lib/i18n";
import type { Company } from "@/lib/types";

export default function NewCompanyPage() {
  const { t, locale } = useLanguage();
  const router = useRouter();
  const { user, isLoading: authLoading } = useAuth();
  const { refresh, setCurrentCompanyId } = useCompany();
  const [name, setName] = useState("");
  const [currency, setCurrency] = useState("USD");
  const [seedDefaults, setSeedDefaults] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    if (!authLoading && !user) router.push("/login");
  }, [authLoading, user, router]);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setIsSubmitting(true);
    try {
      const company = await api.post<Company>("/companies", { name, functionalCurrency: currency });
      if (seedDefaults) {
        await api.post(`/companies/${company.id}/accounts/seed-defaults`, { locale });
      }
      await refresh();
      setCurrentCompanyId(company.id);
      router.push("/");
    } catch (err) {
      setError(rawErrorMessage(err));
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <div className="centered-screen">
      <div className="auth-card">
        <div className="flex-between" style={{ marginBottom: 16 }}>
          <img src="/logo.jpeg" alt={t("common.appName")} className="brand-logo" />
          <LanguageToggle />
        </div>
        <Card>
          <h1>{t("companies.createTitle")}</h1>
          <p className="text-muted" style={{ marginTop: -8, marginBottom: 20 }}>
            {t("companies.createSubtitle")}
          </p>
          <form onSubmit={handleSubmit}>
            <Field label={t("companies.name")}>
              <Input required value={name} onChange={(e) => setName(e.target.value)} />
            </Field>
            <Field label={t("companies.currency")} hint={t("companies.currencyHint")}>
              <div className="currency-grid">
                {CURRENCY_OPTIONS.map((option) => (
                  <button
                    key={option.code}
                    type="button"
                    className={`currency-btn ${currency === option.code ? "active" : ""}`}
                    onClick={() => setCurrency(option.code)}
                  >
                    <span className="currency-symbol">{option.symbol}</span>
                    <span className="currency-code">{option.code}</span>
                  </button>
                ))}
              </div>
            </Field>
            <label className="select-inline" style={{ marginBottom: 14, fontSize: 13.5 }}>
              <input type="checkbox" checked={seedDefaults} onChange={(e) => setSeedDefaults(e.target.checked)} />
              {t("companies.seedDefaults")}
            </label>
            <p className="hint" style={{ marginTop: -10, marginBottom: 14 }}>
              {t("companies.seedDefaultsHint")}
            </p>
            <ErrorText>{error}</ErrorText>
            <Button type="submit" disabled={isSubmitting} style={{ width: "100%" }}>
              {t("common.create")}
            </Button>
          </form>
        </Card>
      </div>
    </div>
  );
}
