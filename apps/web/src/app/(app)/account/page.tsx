"use client";

import { useSearchParams } from "next/navigation";
import { useEffect, useState, type FormEvent } from "react";
import { Button, Card, ErrorText, Field, Input, PageHeader } from "@/components/ui";
import { useAuth } from "@/lib/auth-context";
import { useCompany } from "@/lib/company-context";
import { rawErrorMessage } from "@/lib/format-error";
import { useT } from "@/lib/i18n";

export default function AccountPage() {
  const t = useT();
  const searchParams = useSearchParams();
  const { user, updateProfile } = useAuth();
  const { currentCompany, currentRole } = useCompany();

  const [tab, setTab] = useState<"info" | "edit">(searchParams.get("tab") === "edit" ? "edit" : "info");
  const [fullName, setFullName] = useState(user?.fullName ?? "");
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    if (user) setFullName(user.fullName);
  }, [user]);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setSuccess(false);
    setIsSubmitting(true);
    try {
      await updateProfile(fullName);
      setSuccess(true);
    } catch (err) {
      setError(rawErrorMessage(err));
    } finally {
      setIsSubmitting(false);
    }
  }

  if (!user) return null;

  return (
    <>
      <PageHeader title={t("account.title")} />

      <div className="tabs">
        <button type="button" className={`tab ${tab === "info" ? "active" : ""}`} onClick={() => setTab("info")}>
          {t("account.infoTab")}
        </button>
        <button type="button" className={`tab ${tab === "edit" ? "active" : ""}`} onClick={() => setTab("edit")}>
          {t("account.editTab")}
        </button>
      </div>

      {tab === "info" && (
        <Card>
          <div className="form-row">
            <div>
              <div className="label">{t("account.fullName")}</div>
              {user.fullName}
            </div>
            <div>
              <div className="label">{t("account.email")}</div>
              {user.email}
            </div>
            {currentCompany && currentRole && (
              <div>
                <div className="label">{t("account.role")}</div>
                {currentRole} · {currentCompany.name}
              </div>
            )}
            {user.createdAt && (
              <div>
                <div className="label">{t("account.memberSince")}</div>
                {user.createdAt.slice(0, 10)}
              </div>
            )}
          </div>
        </Card>
      )}

      {tab === "edit" && (
        <Card>
          <form onSubmit={handleSubmit}>
            <Field label={t("account.fullName")}>
              <Input required value={fullName} onChange={(e) => setFullName(e.target.value)} />
            </Field>
            <Field label={t("account.email")}>
              <Input value={user.email} disabled />
            </Field>
            <ErrorText>{error}</ErrorText>
            {success && <p className="hint" style={{ color: "var(--color-success)" }}>{t("account.saveSuccess")}</p>}
            <Button type="submit" disabled={isSubmitting}>
              {t("common.save")}
            </Button>
          </form>
        </Card>
      )}
    </>
  );
}
