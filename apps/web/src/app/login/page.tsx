"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { LanguageToggle } from "@/components/language-toggle";
import { Button, Card, ErrorText, Field, Input } from "@/components/ui";
import { rawErrorMessage } from "@/lib/format-error";
import { useAuth } from "@/lib/auth-context";
import { useT } from "@/lib/i18n";

export default function LoginPage() {
  const t = useT();
  const router = useRouter();
  const { login } = useAuth();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setIsSubmitting(true);
    try {
      await login(email, password);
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
          <h1>{t("auth.loginTitle")}</h1>
          <p className="text-muted" style={{ marginTop: -8, marginBottom: 20 }}>
            {t("auth.loginSubtitle")}
          </p>
          <form onSubmit={handleSubmit}>
            <Field label={t("common.email")}>
              <Input type="email" required value={email} onChange={(e) => setEmail(e.target.value)} />
            </Field>
            <Field label={t("auth.password")}>
              <Input type="password" required value={password} onChange={(e) => setPassword(e.target.value)} />
            </Field>
            <ErrorText>{error}</ErrorText>
            <Button type="submit" disabled={isSubmitting} style={{ width: "100%", marginTop: 8 }}>
              {t("auth.loginCta")}
            </Button>
          </form>
        </Card>
        <p className="text-muted" style={{ textAlign: "center", marginTop: 16 }}>
          {t("auth.noAccount")} <Link href="/register">{t("auth.goToRegister")}</Link>
        </p>
      </div>
    </div>
  );
}
